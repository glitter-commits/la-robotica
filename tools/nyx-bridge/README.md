# Nyx Connect (phase 1): live CODE27 Nyx inside the Unreal game

Talk to the real Nyx from Ruby's CODE27 by pressing E next to her in LaRobotica.
Her identity, memories and voice stay on the device; the game only passes text through a local bridge.

    Unreal (NyxChat) -> 127.0.0.1 bridge (per-launch token) -> signed CODE27 LAN API -> Nyx -> Ollama Qwen

## On Ruby's PC
The working copy lives in the local Unreal project (Alt/ is not committed):
- `Alt/NyxBridge/` : the files in this folder (`bridge.py`, `code27.py`, `gate_a.py`, `Start Nyx Bridge.bat`)
- `Alt/Source/LaRobotica/NyxChat.h/.cpp` : copies in `unreal/`
- `Alt/Source/LaRobotica/Interactions.cpp` and `LaRobotica.Build.cs` : changes in `unreal/Interactions-and-Build.diff`

To play: run `Alt/NyxBridge/Start Nyx Bridge.bat`, type the six-digit code shown on CODE27 (hidden, never saved), keep the window open, then press Play in Unreal and press E on Nyx.

## Safety
- Bridge listens on 127.0.0.1 only, needs a random per-launch bearer token (`Alt/Saved/NyxBridge/bridge.json`, blanked on exit), rejects other Host headers and any browser Origin/Referer, and exposes only status / chat / poll / cancel.
- Pairing code and CODE27 secret stay in memory only. No request or reply logging.
- Every turn uses `retention: none` (nothing saved to Nyx's history, memory or diary) and `tools: none` (a device tool call returned NETWORK_ERROR in testing). Saving, tools and voice are opt-in for later.
- Each game message carries a short labelled scene note so Nyx knows she is in LaRobotica. No persona or family data in game files.
- Live replies never go to TownLink posts, save games or the Unreal log. If the bridge is offline the chat box says so and shows Nyx's scripted line, labelled as scripted.

## Tests (19/12/2026)
- Gate A on the real device: pairing, Nyx found in slot 5, text and memory-read turns pass. Payload modes confirmed: `empty` and `json`.
- Unreal editor build succeeded; bridge offline tests 14/14.
- In game: E opened the chat and Nyx answered in character.
- Awaiting ChatGPT's independent audit before merge.
