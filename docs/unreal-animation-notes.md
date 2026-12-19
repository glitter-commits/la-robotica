# Unreal animation notes: making residents feel alive

Written 19/12/2026 by Claude (cloud) for the next AI working in the Unreal `Alt` project. Nothing here has been done in Unreal yet. Only one AI in `Alt` at a time (AGENTS.md), so check the handover first.

The web preview now does all of this in `src/life.js`, reading `src/data/resident-life.json`. Copy the ideas, not the code.

## Why the wave looks stiff now

- The wave clip is played at full weight with a short blend, then snaps back to idle when it ends.
- The body doesn't turn to the player, the head doesn't look, nothing else moves. Only one arm is alive.
- Every resident plays the same idle in sync, at the same speed.

## Fixes, cheapest first

1. **Blend the wave properly.** Use a Slot montage on an UpperBody slot (Layered blend per bone from `spine`), blend in 0.3 s, blend out 0.45 s, and start the blend out before the clip ends. Never let it pop to idle.
2. **Turn to face the player** before and during a greeting (RInterpTo on actor yaw, about 6/s). Stop walking while greeting.
3. **Head look-at.** In the Anim BP, add Look At (or Transform Bone) on `neck` (40%) and `head` (60%), clamped to about 60° yaw and 17° pitch, interpolated (never snapping). Target: the player inside `curiosity` metres, else a nearby friend from `friends`, else small random glances every 0.7 to 3 s.
4. **Anticipation and lean.** On a wave, lean the spine back about 3° for the first 15%, then forward about 4° with a head tilt (roll about 7°). A `big-wave` is 1.4x that, `small-wave` 0.6x with the clip at 70% weight.
5. **Nod and bow** without new clips: additive head pitch (nod, about 17° then 7°) or spine pitch (bow, about 24°) on a smooth sin² curve, 1.5 s and 1.9 s.
6. **Blink.** Dirk and Nyx have `blink` morph targets: close in 70 ms, open in 130 ms, every `blinkEvery` seconds with jitter, sometimes twice, and on big head turns. Others need a blink shape key added (Tripo or Blender) before they can blink.
7. **Breathing and weight shift.** Additive layer: hips yaw/roll about 2° on a slow sine (0.4 Hz × energy), spine counter-roll, chest pitch about 1° at breathing rate. Fade it out while walking.
8. **Idle variety.** Start each idle at a random time and play rate 0.88 to 1.04 × energy, so the town isn't breathing in step.
9. **Wrist follow-through.** A spring on `hand` that lags the forearm and overshoots slightly (Spring Controller or AnimDynamics on `hand`).
10. **Habits per resident** (`quirk`): `scan` glances around, `sky-gaze` looks up for 3 s, `beat-bob` nods at about 1.6 Hz, `still` barely moves, `fidget` shifts more often.

## Loading the data

`src/data/resident-life.json` has `default` plus `residents.<id>` with `energy`, `posture`, `greeting`, `quirk`, `blinkEvery`, `curiosity` and `friends`. It isn't in `scripts/sync-unreal.mjs` yet: add `'resident-life'` to its list of source files when Unreal starts reading it. The values are a first draft, so Ruby may change them.

## Later, bigger wins

- Real greeting clips (wave, nod, bow, salute) from Mixamo or Tripo, retargeted to the shared rig.
- Idle breaks (stretch, check phone, look at watch) chosen at random every 10 to 20 s.
- Two residents who are friends turn to each other and do talk gestures when both are standing still nearby.
