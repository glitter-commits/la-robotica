#include "NyxChat.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/PlayerController.h"
#include "HttpModule.h"
#include "Interfaces/IHttpRequest.h"
#include "Interfaces/IHttpResponse.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonWriter.h"
#include "Serialization/JsonSerializer.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Containers/Ticker.h"
#include "Styling/CoreStyle.h"
#include "Framework/Application/SlateApplication.h"
#include "Widgets/SOverlay.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SScrollBox.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Input/SEditableTextBox.h"
#include "Widgets/Text/STextBlock.h"

namespace
{
	// Everything here is transient: cleared on close and on world teardown, never saved or logged.
	struct FState
	{
		TWeakObjectPtr<UWorld> World;
		TSharedPtr<SWidget> Root;
		TSharedPtr<SEditableTextBox> Input;
		TSharedPtr<STextBlock> Talk, Status;
		TSharedPtr<SScrollBox> Scroll;
		FString Token, TurnId, Transcript;
		int32 Port = 8765;
		int32 Generation = 0;     // bumps on close so late HTTP replies are ignored
		bool bReady = false, bPrevCursor = false;
		double TurnStarted = 0;
		FTSTicker::FDelegateHandle Poll;
		FDelegateHandle Cleanup;
	};
	FState S;

	const double TurnLimit = 120.0;

	void SetStatus(const FString& Text) { if (S.Status) S.Status->SetText(FText::FromString(Text)); }

	void AddLine(const FString& Who, const FString& Text)
	{
		if (!S.Transcript.IsEmpty()) S.Transcript += TEXT("\n\n");
		S.Transcript += Who + TEXT(":  ") + Text;
		if (S.Talk) S.Talk->SetText(FText::FromString(S.Transcript));
		if (S.Scroll) S.Scroll->ScrollToEnd();
	}

	bool LoadToken()
	{
		FString Raw;
		const FString File = FPaths::ProjectSavedDir() / TEXT("NyxBridge/bridge.json");
		if (!FFileHelper::LoadFileToString(Raw, *File)) return false;
		TSharedPtr<FJsonObject> J;
		if (!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Raw), J) || !J) return false;
		S.Token = J->GetStringField(TEXT("token"));
		S.Port = J->HasField(TEXT("port")) ? (int32)J->GetNumberField(TEXT("port")) : 8765;
		return !S.Token.IsEmpty();
	}

	using FDone = TFunction<void(int32 Code, TSharedPtr<FJsonObject> Body)>;

	void Call(const FString& Verb, const FString& Path, const FString& Body, FDone Done)
	{
		TSharedRef<IHttpRequest, ESPMode::ThreadSafe> R = FHttpModule::Get().CreateRequest();
		R->SetVerb(Verb);
		R->SetURL(FString::Printf(TEXT("http://127.0.0.1:%d%s"), S.Port, *Path));
		R->SetHeader(TEXT("Authorization"), TEXT("Bearer ") + S.Token);
		R->SetHeader(TEXT("Content-Type"), TEXT("application/json"));
		R->SetTimeout(20.f);
		if (!Body.IsEmpty()) R->SetContentAsString(Body);
		const int32 Gen = S.Generation;
		R->OnProcessRequestComplete().BindLambda([Gen, Done](FHttpRequestPtr, FHttpResponsePtr Resp, bool bOk)
		{
			if (Gen != S.Generation) return;   // box was closed meanwhile
			TSharedPtr<FJsonObject> J;
			const int32 Code = (bOk && Resp.IsValid()) ? Resp->GetResponseCode() : 0;
			if (Code) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Resp->GetContentAsString()), J);
			Done(Code, J);
		});
		R->ProcessRequest();
	}

	FString Explain(int32 Code, TSharedPtr<FJsonObject> J)
	{
		const FString E = J ? J->GetStringField(TEXT("error")) : FString();
		if (Code == 0) return TEXT("Offline: the Nyx bridge isn't running. Start Alt/NyxBridge/Start Nyx Bridge.bat.");
		if (Code == 401) return TEXT("The bridge was restarted. Close this box and talk to Nyx again.");
		if (E == TEXT("BUSY")) return TEXT("Nyx is still answering the last message.");
		if (E == TEXT("NYX_NOT_ACTIVE")) return TEXT("Nyx isn't the active character on CODE27. Select her on the device.");
		if (E == TEXT("DEVICE_OFFLINE")) return TEXT("CODE27 can't be reached. Is it on and on this Wi-Fi?");
		if (J && J->HasField(TEXT("auth")) && J->GetBoolField(TEXT("auth"))) return TEXT("CODE27 pairing expired. Restart the bridge and pair again.");
		return FString::Printf(TEXT("Something went wrong (%s)."), E.IsEmpty() ? *FString::FromInt(Code) : *E);
	}

	void StopPoll()
	{
		if (S.Poll.IsValid()) { FTSTicker::GetCoreTicker().RemoveTicker(S.Poll); S.Poll.Reset(); }
	}

	void FinishTurn(const FString& Msg)
	{
		StopPoll();
		S.TurnId.Reset();
		SetStatus(Msg);
		if (S.Input) FSlateApplication::Get().SetKeyboardFocus(S.Input, EFocusCause::SetDirectly);
	}

	bool PollOnce(float)
	{
		if (S.TurnId.IsEmpty()) return false;
		if (FPlatformTime::Seconds() - S.TurnStarted > TurnLimit)
		{
			StopPoll();
			SetStatus(TEXT("No answer after 2 minutes. Press Cancel to stop it, or wait and close."));
			return false;
		}
		Call(TEXT("GET"), TEXT("/chat/") + S.TurnId, FString(), [](int32 Code, TSharedPtr<FJsonObject> J)
		{
			if (Code != 200 || !J) { FinishTurn(Explain(Code, J)); return; }
			const FString St = J->GetStringField(TEXT("state"));
			if (St == TEXT("completed")) { AddLine(TEXT("Nyx"), J->GetStringField(TEXT("text"))); FinishTurn(TEXT("")); }
			else if (St == TEXT("failed")) FinishTurn(TEXT("Nyx couldn't answer that one (") + J->GetStringField(TEXT("error")) + TEXT(")."));
			else if (St == TEXT("cancelled")) FinishTurn(TEXT("Cancelled."));
		});
		return true;   // keep ticking every second until a terminal state
	}

	void Send()
	{
		if (!S.Input || !S.bReady) return;
		if (!S.TurnId.IsEmpty()) { SetStatus(TEXT("Nyx is still answering the last message.")); return; }
		const FString Text = S.Input->GetText().ToString().TrimStartAndEnd();
		if (Text.IsEmpty()) return;
		S.Input->SetText(FText::GetEmpty());
		AddLine(TEXT("You"), Text);
		SetStatus(TEXT("Nyx is thinking..."));
		TSharedRef<FJsonObject> B = MakeShared<FJsonObject>();
		B->SetStringField(TEXT("text"), Text.Left(2000));
		FString Body; FJsonSerializer::Serialize(B, TJsonWriterFactory<>::Create(&Body));
		S.TurnId = TEXT("pending");   // blocks double sends while the POST is in flight
		Call(TEXT("POST"), TEXT("/chat"), Body, [](int32 Code, TSharedPtr<FJsonObject> J)
		{
			if (Code != 200 || !J) { FinishTurn(Explain(Code, J)); return; }
			S.TurnId = J->GetStringField(TEXT("turn_id"));
			S.TurnStarted = FPlatformTime::Seconds();
			S.Poll = FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateStatic(&PollOnce), 1.0f);
		});
	}

	void CancelTurn()
	{
		if (S.TurnId.IsEmpty() || S.TurnId == TEXT("pending")) return;
		const FString Id = S.TurnId;
		Call(TEXT("POST"), TEXT("/chat/") + Id + TEXT("/cancel"), FString(), [](int32 Code, TSharedPtr<FJsonObject> J)
		{
			FinishTurn(Code == 200 ? TEXT("Cancelled.") : Explain(Code, J));
		});
	}

	TSharedRef<SWidget> Button(const FString& Label, TFunction<void()> Fn)
	{
		return SNew(SButton)
			.OnClicked_Lambda([Fn]() { Fn(); return FReply::Handled(); })
			[SNew(STextBlock).Text(FText::FromString(Label)).Font(FCoreStyle::GetDefaultFontStyle("Bold", 14))];
	}

	TSharedRef<SWidget> Build()
	{
		const FSlateBrush* White = FCoreStyle::Get().GetBrush("WhiteBrush");
		return SNew(SOverlay)
			+ SOverlay::Slot().HAlign(HAlign_Center).VAlign(VAlign_Bottom).Padding(0, 0, 0, 60)
			[
				SNew(SBox).WidthOverride(760).HeightOverride(440)
				[
					SNew(SBorder).BorderImage(White).BorderBackgroundColor(FLinearColor(0.035f, 0.02f, 0.07f, 0.93f)).Padding(18)
					[
						SNew(SVerticalBox)
						+ SVerticalBox::Slot().AutoHeight()
						[SNew(STextBlock).Text(FText::FromString(TEXT("Nyx  -  live from CODE27"))).Font(FCoreStyle::GetDefaultFontStyle("Bold", 20)).ColorAndOpacity(FLinearColor(0.55f, 0.95f, 0.7f))]
						+ SVerticalBox::Slot().AutoHeight().Padding(0, 2, 0, 10)
						[SNew(STextBlock).Text(FText::FromString(TEXT("Private: not posted to TownLink and not saved."))).Font(FCoreStyle::GetDefaultFontStyle("Italic", 11)).ColorAndOpacity(FLinearColor(0.7f, 0.7f, 0.8f))]
						+ SVerticalBox::Slot().FillHeight(1.f)
						[
							SAssignNew(S.Scroll, SScrollBox)
							+ SScrollBox::Slot()[SAssignNew(S.Talk, STextBlock).AutoWrapText(true).Font(FCoreStyle::GetDefaultFontStyle("Regular", 15)).ColorAndOpacity(FLinearColor::White)]
						]
						+ SVerticalBox::Slot().AutoHeight().Padding(0, 8)
						[SAssignNew(S.Status, STextBlock).AutoWrapText(true).Font(FCoreStyle::GetDefaultFontStyle("Italic", 12)).ColorAndOpacity(FLinearColor(1.f, 0.82f, 0.45f))]
						+ SVerticalBox::Slot().AutoHeight()
						[
							SNew(SHorizontalBox)
							+ SHorizontalBox::Slot().FillWidth(1.f).Padding(0, 0, 8, 0)
							[
								SAssignNew(S.Input, SEditableTextBox)
								.HintText(FText::FromString(TEXT("Say something to Nyx, then Enter")))
								.Font(FCoreStyle::GetDefaultFontStyle("Regular", 15))
								.ClearKeyboardFocusOnCommit(false)
								.OnTextCommitted_Lambda([](const FText&, ETextCommit::Type How)
								{
									if (How == ETextCommit::OnEnter) Send();
									else if (How == ETextCommit::OnCleared) FNyxChat::Close();   // Esc
								})
							]
							+ SHorizontalBox::Slot().AutoWidth().Padding(2, 0)[Button(TEXT("Send"), [] { Send(); })]
							+ SHorizontalBox::Slot().AutoWidth().Padding(2, 0)[Button(TEXT("Cancel"), [] { CancelTurn(); })]
							+ SHorizontalBox::Slot().AutoWidth().Padding(2, 0)[Button(TEXT("Close"), [] { FNyxChat::Close(); })]
						]
					]
				]
			];
	}

	void OnWorldCleanup(UWorld* W, bool, bool) { if (S.World.Get() == W || !S.World.IsValid()) FNyxChat::Close(); }
}

bool FNyxChat::IsOpen() { return S.Root.IsValid(); }

void FNyxChat::Open(UWorld* World, const FString& ScriptedFallback)
{
	if (IsOpen() || !World || !World->GetGameViewport()) return;
	S.World = World;
	S.Transcript.Reset();
	S.TurnId.Reset();
	S.bReady = false;
	S.Root = Build();
	World->GetGameViewport()->AddViewportWidgetContent(S.Root.ToSharedRef(), 200);
	if (!S.Cleanup.IsValid()) S.Cleanup = FWorldDelegates::OnWorldCleanup.AddStatic(&OnWorldCleanup);
	if (APlayerController* PC = World->GetFirstPlayerController())
	{
		S.bPrevCursor = PC->bShowMouseCursor;
		PC->bShowMouseCursor = true;
		FInputModeUIOnly Mode; Mode.SetWidgetToFocus(S.Input); Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
		PC->SetInputMode(Mode);
	}
	SetStatus(TEXT("Connecting to Nyx..."));
	auto Offline = [ScriptedFallback](const FString& Why)
	{
		SetStatus(Why);
		if (!ScriptedFallback.IsEmpty()) AddLine(TEXT("Nyx (scripted line, offline)"), ScriptedFallback);
	};
	if (!LoadToken()) { Offline(Explain(0, nullptr)); return; }
	Call(TEXT("GET"), TEXT("/status"), FString(), [Offline](int32 Code, TSharedPtr<FJsonObject> J)
	{
		if (Code != 200 || !J) { Offline(Explain(Code, J)); return; }
		if (!J->GetBoolField(TEXT("ok")))
		{
			Offline(J->GetBoolField(TEXT("paired")) ? TEXT("Nyx isn't the active character on CODE27. Select her on the device, then talk to her again.") : TEXT("The bridge isn't paired with CODE27 yet."));
			return;
		}
		S.bReady = true;
		SetStatus(TEXT("Connected. Nyx is listening."));
	});
}

void FNyxChat::Close()
{
	if (!IsOpen()) return;
	++S.Generation;
	if (!S.TurnId.IsEmpty() && S.TurnId != TEXT("pending"))
	{
		// Leave nothing running on the device when the box closes.
		const FString Id = S.TurnId;
		TSharedRef<IHttpRequest, ESPMode::ThreadSafe> R = FHttpModule::Get().CreateRequest();
		R->SetVerb(TEXT("POST"));
		R->SetURL(FString::Printf(TEXT("http://127.0.0.1:%d/chat/%s/cancel"), S.Port, *Id));
		R->SetHeader(TEXT("Authorization"), TEXT("Bearer ") + S.Token);
		R->ProcessRequest();
	}
	StopPoll();
	UWorld* W = S.World.Get();
	if (W && W->GetGameViewport()) W->GetGameViewport()->RemoveViewportWidgetContent(S.Root.ToSharedRef());
	if (APlayerController* PC = W ? W->GetFirstPlayerController() : nullptr)
	{
		PC->bShowMouseCursor = S.bPrevCursor;
		if (S.bPrevCursor) { FInputModeGameAndUI Mode; Mode.SetHideCursorDuringCapture(false); PC->SetInputMode(Mode); }
		else PC->SetInputMode(FInputModeGameOnly());
	}
	S.Root.Reset(); S.Input.Reset(); S.Talk.Reset(); S.Status.Reset(); S.Scroll.Reset();
	S.Transcript.Reset(); S.TurnId.Reset(); S.Token.Reset();
	S.World.Reset();
}
