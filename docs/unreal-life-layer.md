# Making residents feel alive in Unreal

Notes for the next AI that has the Unreal `Alt` project (only one AI in Unreal at a time, see AGENTS.md). Written 19/12/2026 from the web preview work. Nothing here has been done in Unreal yet.

## Why they feel stiff

- Every resident GLB in `models/residents/` has the same four baked clips: `idle` (3 s), `walk`, `run` and `wave` (2 s).
- The baked `wave` moves only the right upper arm, the right forearm and the head a little. The spine, chest, hips, left arm and hand stay frozen, so it looks like a robot arm on a statue.
- The baked `idle` hardly moves (under 2 degrees on any bone), and every resident starts it at frame 0, so the whole town breathes in sync.

## What the web preview does now (copy the idea)

`src/life.js` adds a procedural layer **after** the animation update each frame:

1. **Breathing**: chest and spine pitch on a slow sine, shoulders lift slightly.
2. **Weight shift**: hips roll slowly, spine counter-rolls, head stays level.
3. **Look at the player**: head 50%, neck 32%, chest 18% of the yaw, clamped to about 65 degrees, smoothed. Only when the player is close and in front.
4. **Idle glances and quirks**: random small head moves plus personality quirks (look-up, nod-to-beat, scan, and so on) every few seconds.
5. **Blinks**: the `blink` morph target, random 1.6 to 6 s, sometimes a double blink. Most models have `blinkLeft`, `blinkRight`, `blink`, plus visemes `aa ih ou ee oh` (good for talking later).
6. **Procedural wave instead of the baked one**: anticipation dip, eased rise with a small overshoot, forearm wobble with the hand following a beat later, eased lower. Torso leans, head nods, free arm reacts. Styles: `big`, `small`, `royal`, `salute`, `double`, `point`, `nod`.
7. **Turn to face** the person who greets them before waving, and ease all turns (no snapping).
8. Random start time on idle, per-resident play rate and walk speed.

## Data to load

`src/data/personalities.json` (synced to `Alt/Content/Data/` by `node scripts/sync-unreal.mjs`): per resident `energy`, `tempo`, `wave`, `hand`, `lean`, `chin`, `tilt`, `sway`, `curiosity`, `blinkRate`, `quirks`, and `greetings` per part of the day. Greeting lines are drafts until Ruby confirms them.

## Suggested Unreal steps

1. **Animation Blueprint**: after the locomotion state machine, add a `Layered blend per bone` from `spine` (the resident rigs use VRM-style names: hips, spine, chest, neck, head) for the upper body, then `Transform (Modify) Bone` nodes (additive, component space) on spine, neck and head driven by variables `LookYaw`, `LookPitch`, `Breath`, `Shift`. Or one `Look At` node on the head with a clamp.
2. **Wave**: either make a better wave montage (anticipation, overshoot, follow-through, torso and head involved), or drive arm targets with `Two Bone IK` on the arm and a hand effector that moves along the wave curve in `life.js` (`ARM_POSES`). Play it as a montage on an `UpperBody` slot so they can wave while standing or walking.
3. **Desync**: on spawn, set a random start position on idle and a play rate of `0.85 + tempo * 0.15`.
4. **Blink**: a timer in the character that sets the `blink` morph target (`SetMorphTarget`) with the same curve.
5. **Turn to face**: when the player presses E on a resident, rotate the actor toward the player with `RInterpTo` (speed about 5) before the wave montage.
6. Load `personalities.json` the same way `TownData.cpp` loads `lantern-lane.json`.

Back up any file you edit to `<name>.bak-DDMMYYYY` first, and merge into the newest `LanternLane.cpp` and `LanternHUD.h`.
