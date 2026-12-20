#pragma once
#include "CoreMinimal.h"

class UWorld;

// Nyx Connect phase 1 (19/12/2026): a private, transient chat box for the real Nyx on Ruby's CODE27.
// Talks only to the local bridge (Alt/NyxBridge/bridge.py) on 127.0.0.1 with its per-launch token.
// Live replies are never written to TownLink posts, save games or the log.
// When the bridge is offline the box says so and shows Nyx's usual scripted line, labelled as scripted.
class FNyxChat
{
public:
	static void Open(UWorld* World, const FString& ScriptedFallback);
	static bool IsOpen();
	static void Close();
};
