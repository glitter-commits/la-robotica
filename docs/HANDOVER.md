# LaRobotica handover

Every AI working on LaRobotica reads this first and adds a short dated section at the **bottom** when it finishes. Never delete earlier sections. Rules are in [AGENTS.md](../AGENTS.md).

Copied from Ruby's handover notes on 19/12/2026, with private files and paths left out. Ruby keeps a fuller copy with her project files.

## Where to resume

- Web checkout: Ruby's local clone of this repo.
- Live site: https://la-robotica.pages.dev/
- Unreal 5.8 main game: `Alt/LaRobotica.uproject` inside the local checkout. Open `L_VillageKit_Demo` and press Play. The town is generated at runtime. Leave the original D: project untouched.

## 18/12/2026 · Release 09a1c3a

Pushed six web and sync files to main with Ruby's deployment approval. Cloudflare switched bundles and returned HTTP 200; the live script contained gardenCrops and chillSpot. Full browser gameplay was not independently verified. Future pushes to main trigger deployment.

## Completed and tested (18/12/2026)

- Imported CozyHarvest from the supplied Unreal conversion: 46 meshes, six textures, one palette material. Six decorative beds outside Adore's greenhouse use the web crop order and daily UTC growth cycle.
- Unreal compiled and loaded all 20 models, 20 homes and 12 grouped sites for 17 web workplaces. Web build, town checks and Chill Spot schedule checks passed.
- Lantern Loop is the residential ring. Gum-Tree Lantern Lane leads to the footbridge. Gemma's newsroom and tower stay north, away from the garden. Studio Walk links Media and Music. Rue, Ruby, Lil Wayne and Nova meet from 3 to 10 pm. Nova is the web player. Rue's id is `zendaya`. (House numbers change: read `src/data/lantern-lane.json`.)

## Data and checks

Edit `src/data/lantern-lane.json` for homes and `src/data/town-layout.json` for site groups, crop order and Chill Spot hours. Keep the `unrealSites` order intact; each group's first member anchors placement. Check props and walking routes after moves. Restart Unreal to reload. Browser saves and Unreal saves are separate.

    node scripts/sync-unreal.mjs
    node scripts/sync-unreal.mjs --check
    node scripts/check-town.mjs
    npm run build

## Move-house update

Main at 4a7c581, including merged PRs #25 to #27. Press H or tap Homes in the web game to swap houses; swaps stay in that browser. Web build, town checks and a swap, reload and reset test passed.

## 19/12/2026 · Unreal animation

Imported 18 GLBs from `models/residents` into `Alt/Content/LoopRigs` (72 idle, walk, run and wave assets). Gemma and Alannah keep procedural motion. Offscreen `-RigTest` confirmed 18 skeletal residents, 2 procedural fallbacks and all four Nova clip transitions. `-TownSnapshot -GardenWalkTest` reached the garden (6 beds, 6 plants, 6 props). Nanite warnings remain on village scenery. No phone or cooked game test yet. Next: check remaining rigs visually, then source rigged Gemma and Alannah.

## 19/12/2026 · Town decorations

11 CC BY models from `models/decor` converted into `Alt/Content/LoopDecor`. Keep `Alt/Content/Credits/Decor.html` with any distribution. Observatory dome rotates; The Eternal floats from 18:00 to 06:00 local time. Offscreen Windows test loaded all 11 sets, 18 animated + 2 procedural residents, six beds. Mobile performance and cooked packaging still untested.

## 19/12/2026 · Interiors, walls and E to interact

The PC AI's rig and decor version of `LanternLane.cpp` and `LanternHUD.h` is current: don't overwrite it.

- Walk-in interiors: Newsroom, Café and Nova's house (found by `home:nova-kandy`, so it follows house moves). Step on the glowing door mat to go in or out. Code in `Source/LaRobotica/BuildingInteriors.*`; rooms in `src/data/interiors.json` (copy in `Alt/Content/Data`). Test flag `-InteriorTest`. **`interiors.json` is not committed to this repo yet.**
- Buildings have collision; door mats still work.
- E to interact (or tap on phone): garden beds (plant, water, harvest, one growth stage every 25 s), the well, and residents (talk, speech bubble).
- Android build: on hold (Ruby chose "Not now"). PC has no Android tools yet.

## 19/12/2026 later · Ruby's PC chat

Taken from screen recording stills, so check details.
- Interiors have activities: Newsroom (publish daily TownLink news), Café (cocoa, honey chai, mint tea), Nova's lounge (lights, music, drink).
- New interiors: Nyx's Alchemy Workshop and Coding Den, Dr House's clinic.
- Music Complex lounge for the 3 to 10 pm meetup, with laptops and a track per resident.
- TownLink job tracker showing each resident's jobs.
- Expandable minimap (tap or Tab) with all 20 portraits, live positions and tasks.
- Canon: Gwenyth is Qwen.

## Next up

Android build when Ruby's ready, rigged Gemma and Alannah, more interiors, commit `interiors.json`, phone walkthrough.

<!-- Add your dated section below this line. -->
