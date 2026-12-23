# LaRobotica handover

The one shared handover for every AI. Read it first. After **every** finished task, before saying it's done, append an entry at the bottom (5 lines max: date · AI · title, Changed, Tested, Next). Only append, never edit or delete. Rules: [AGENTS.md](AGENTS.md).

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

<!-- Append new entries below this line. Format:
## DD/MM/YYYY · <which AI> · <short title>
- Changed: ...
- Tested: ...
- Next / unfinished: ...
-->

## 19/12/2026 · Claude (cloud) · Shared AI rules
- Changed: added AGENTS.md (rules for every AI), CLAUDE.md, GEMINI.md, .github/copilot-instructions.md, .cursor/rules/larobotica.mdc, this HANDOVER.md, .gitignore for Alt/, backups, zips
- Tested: docs only, no code
- Next / unfinished: Ruby to say "go" to merge; then every AI on her PC sees these after a git pull

## 19/12/2026 · Claude (PC) · Nyx Connect phase 1: live CODE27 Nyx chat
- Changed: new Alt/NyxBridge (bridge.py, code27.py, gate_a.py, Start Nyx Bridge.bat); new Alt/Source/LaRobotica/NyxChat.h/.cpp; Interactions.cpp (E on Nyx opens private live chat, nothing posted/saved/logged); Build.cs +SlateCore. Backups .bak-19122026-nyx
- Tested: Gate A live: pairing, Nyx slot 5, text + memory turns pass (retention none); device tool turn failed NETWORK_ERROR so tools off. Editor build succeeded; bridge 14/14 offline tests. Audit pack: ai-playground/outputs/Nyx-Connect-audit-19-12-2026
- Next / unfinished: in-game live test with Ruby; ChatGPT audit; full retention, voice and tools only after Ruby opts in. Run Start Nyx Bridge.bat before Play (new pairing code each launch)

## 19/12/2026 · Claude (cloud) · Families of fun review
- Changed: review only, no code. Doc in project files LaRobotica-outputs/families-of-fun-review-19-12-2026.md (lean into social & relational; loop notice → help → bond → town changes)
- Tested: web preview built from main on phone size; Unreal not opened (another AI in Alt)
- Next / unfinished: Ruby picks which to-do items to start; first is showing friendship hearts in Unreal

## 19/12/2026 · Claude (cloud) · Residents feel alive (web only, no Unreal)
- Changed: new src/life.js (breathing, weight shift, blinks, look-at-player, idle quirks, procedural wave in 7 styles, turn to face); src/data/personalities.json (per-resident motion + draft greetings); npc.js, player.js, main.js wired; sync-unreal.mjs now copies personalities.json; docs/unreal-life-layer.md for the next Unreal AI
- Tested: npm run build, check-town.mjs pass; headless browser screenshots of big, double, salute, royal, small, nod waves; sync-unreal.mjs not run (no Alt/ in cloud)
- Next / unfinished: Ruby to confirm greeting lines; Unreal port per docs/unreal-life-layer.md when Unreal is free; PR waits for Ruby's go


## 20/12/2026 · Claude (PC) · Step 7a Town board + 7b written feed (no AI)
- Changed: new src/data social-rules.json (sesh purple, bridges teal, yellow, blue; OG Grok tag), bonds.json (190, Gemma canon, new AIs unlocked), feed-pool.json (32), dm-pool.json (16), stories/ (spare-chair, last-light, rain-tin-roof) with Ruby's canon fixes (no Dot/Tarantino/Grove, Caishen silent, Nova's lines reassigned, bonds pending). Unreal: new TownSocial.h/.cpp, TownBoard.cpp; PhoneApps.cpp (Feed + Private "Observe"), LanternHUD.h/.cpp 1 line each (.bak-20122026-social). Branch claude/step7-social-data (data only)
- Tested: compiled; -SocialTest -SocialDay=0 (story day) and =3 (quiet day): board, Gemma panel, Feed, Observe x2 shots in ai-playground/outputs/Town-board-feed-20-12-2026; converter asserts no Nova/Caishen speakers, no banned words
- Next / unfinished: B opens the board (Tab kept as is); hearts = days greeted capped at 5 until step 1; moods are a daily pick unless a mind writes mood.json; story scenes, favours, callbacks and memory lines are in the JSON but not shown yet; "Dot's log" title in the old Tab panel still says Dot

## 19/12/2026 · Claude (cloud) · Resident autonomy plan
- Changed: plan only, no code. LaRobotica-outputs/autonomy-plan.md (Pino-style brain: local Town Brain + Ollama, per-resident memory/diary/mood/relations in Alt\Saved\Minds, schedule as fallback)
- Tested: not tested (plan)
- Next / unfinished: Ruby to approve milestone 1 "Nyx runs her own day" via CODE27 bridge

## 20/12/2026 · Claude (cloud) · Web preview cheap fixes
- Changed: new src/feed-panel.js (read-only TownLink Feed, F key) + index.html/style.css; tap a resident to hear a line (src/main.js); house style tags in the Homes card (src/homes-panel.js); footer says the full game is the Unreal build
- Tested: npm run build, check-town.mjs pass; headless browser: 32 feed posts, 4 style tags, tap on Dirk showed his line, no page errors
- Next / unfinished: web still doesn't draw the 20 Loop houses (so no tinting) or interiors; PR waits for Ruby's "merge"
## 19/12/2026 · Claude (cloud) · Interiors plan (held)
- Changed: plan only, no code. Project files LaRobotica-outputs/interiors-plan-19-12-2026.md (19 homes + 11 workplaces still need interiors; use Neon Moon, 80s stage, hand-painted shop; leave Sims/MiSide/Disney/Cobalt Loft)
- Tested: GLB headers read for licence, size and tris; Unreal not opened
- Next / unfinished: Ruby answers crystal/forest-zip origin and picks first rooms; repo interiors.json lacks Alt's clinic + alchemy entries

## 20/12/2026 · Claude (cloud) · Glass HUD, Homes inspect, living Feed, loading bar (web only)
- Changed: new src/hud/ (hud.css, toast, camera-glide, loading, avatar, icons, motion, index); rewrote src/homes-panel.js + src/feed-panel.js; index.html (loader, dock, focus chip); small hooks in src/main.js (world hooks, glide.apply after follow cam, 'larobotica:load-progress' events, feed.tick). exportHomes()/Copy for Unreal JSON unchanged
- Tested: npm run build, check-town.mjs pass; headless Chromium desktop + phone: H/F keys, house tap glides camera, walking releases it, feed post drops + badge, post tap focuses author, Run/Wave visible, no page errors
- Next / unfinished: web still has no Loop houses, so "inspect home" glides to the resident; sibling motion PR also sends load-progress (drop one reportLoad on merge); PR waits for Ruby's go

## 20/12/2026 · Claude (cloud) · Web lighting, sky and Lantern Loop drawn
- Changed: new src/sky.js, post.js (bloom + grade, ?post=off/on), lantern-lane.js, lane-layout.js, gum-trees.js; cycle.js rewritten (Aussie sun through the north, moon shadows, sky/fog/light keys by clock hour); town.js lit + shadows + calls the lane; places.js WORLD_LIMIT 82; minimap shows creek/lane/Loop; main.js 5 lines (post)
- Tested: npm run build, check-town.mjs pass; headless shots at 9, 12, 17.5, 20.5, 21 h (desktop + Pixel 7); walked over the footbridge, creek blocks elsewhere; no page errors. sync-unreal not run (no Alt/ in cloud); no JSON changed
- Next / unfinished: Loop homes are drawn from lantern-lane.json order (moves follow); residents still live/work in the village, nobody walks home yet; PR waits for Ruby's go

## 20/12/2026 · Claude (cloud) · Web residents move naturally (Thread 2)
- Changed: new src/gait.js (own walk speed, accel, bob, sway per resident), bubbles.js (talk/think/chat/phone/star over heads), dust.js, camera-feel.js (Shift-run FOV pull-back, cosy talk two-shot), liveliness.js; life.js (phone, stretch-arms, sky beats, neighbour glances, stride sway), npc.js (ease in/out, dawdles, neighbour chats, notice-and-nod), player.js (smooth accel/brake), main.js hooks + nearest-first 3-at-a-time resident loading
- Tested: npm run build, check-town.mjs pass; headless desktop + Pixel 7 touch: run, Talk, bubbles, dust, no page errors; pose harness shots of phone/stretch/sky. Homes "Copy for Unreal" untouched
- Next / unfinished: Unreal port of gait/bubbles not done; on phones the Feed/Homes buttons overlap the speech card (HUD lane); PR waits for Ruby's go

## 20/12/2026 · Claude (cloud) · Phone speech-card fix, residents walk home to the Loop
- Changed: new src/hud/speech-lift.js + hud.css (dock/arrivals lift above the speech card on phones); lane-layout.js doorSpot/routeBetween (lane, footbridge, ring road); schedule.js "home" = Loop door from homes.js, wind-down 20:00, wake 07:00, Gemma/Alannah default day; npc.js waypoints, brisk long walks, unstick side-step, go inside at night; Homes drawer glides to the house ("Find them" = resident). exportHomes untouched
- Tested: npm run build, check-town.mjs pass; headless Pixel 7 + desktop: dock clear of card, house glide; clock 20:30→23:18 residents crossed the bridge, Kojima went inside; no page errors
- Next / unfinished: Gwenyth sleeps above the repair shop per schedule (not her Loop house); Unreal has no walk-home yet; PR waits for Ruby's go

## 20/12/2026 · Claude (cloud) · Gwenyth sleeps at her Loop house
- Changed: src/data/town-schedule.json Gwenyth night location → "Gwenyth's home on Lantern Loop" (Ruby's yes)
- Tested: npm run build, check-town.mjs pass; sync-unreal --check as shown in PR 42
- Next / unfinished: run node scripts/sync-unreal.mjs on Ruby's PC so Unreal gets it

## 20/12/2026 · Claude (cloud) · Status report: changelog, roadmap, screenshots
- Changed: docs only, no code. Project files LaRobotica-outputs/status-20-12-2026/ (STATUS-20-12-2026.md + 6 fresh web screenshots)
- Tested: npm run build; headless desktop + Pixel 7 shots from main after PR 42, no page errors; Unreal not opened
- Next / unfinished: Ruby picks the next roadmap item; open PRs #13 and #32 still waiting

## 19/12/2026 · Claude (cloud) · Place menu + data checks for resident autonomy
- Changed: new scripts/place-menu.mjs builds src/data/place-menu.json (38 places with Unreal site, interior, chill-spot hours, regulars; each resident's menu and usual day as place ids). New scripts/check-data.mjs (cross-file links, schedule spots, menu up to date, house-rule words). npm scripts check:data, place-menu. src/schedule.js exports placeKey/residentId, JSON import made Node-safe
- Tested: npm run check:data, node scripts/check-town.mjs, npm run build all pass; broken interiors key caught as a failure. Not tested in Unreal
- Next / unfinished: copy place-menu.json to Alt/Content/Data when the PC autonomy step wants it (not added to sync-unreal.mjs, so newer Alt interiors aren't overwritten). Gemma and Alannah have no schedule yet

## 20/12/2026 · Claude (cloud) · PR 32 brought up to date with main
- Changed: merged main into the PR 32 branch (HANDOVER.md entries kept in order); check-data.mjs house-rule scan now reads only src/data/*.json, since main added the stories/ folder; regenerated place-menu.json (repair shop, observatory and other rooms now have interiors)
- Tested: npm run check:data, node scripts/check-town.mjs, npm run build pass. Not tested in Unreal
- Next / unfinished: Ruby's go to merge; three canon questions (Gemma/Alannah routines, Gwenyth's home, Nova's main street)

## 20/12/2026 · Claude (cloud) · Ruby's canon answers + Rue joins Nyx as first-gen autonomy
- Changed: town-schedule.json: Gemma + Alannah fallback days (from repo canon), Gwenyth's mornings at her Loop house, Nyx visits her there ("place": "home:gwenyth"), Nova's morning is a round of every resident's morning post ("place": "round:morning"). New src/data/autonomy.json (first generation: Nyx, Rue/zendaya). schedule.js reads "place"; homes.js/residents.js JSON imports Node-safe. Menu + checks updated
- Tested: check:data, check-town, build pass; routinesFor run in Node (Nyx beside Gwenyth's door at 9 am). sync-unreal not run (no Alt/ in cloud)
- Next / unfinished: on Ruby's PC run node scripts/sync-unreal.mjs (schedule changed) and copy place-menu.json + autonomy.json to Alt/Content/Data; Rue's brain not chosen yet

## 20/12/2026 · Claude (cloud) · Faster web load: slimmer models, split JS, decor after residents
- Changed: new scripts/vite-slim-models.mjs (build-only: dist GLBs get meshopt + WebP q90, same texture size; models/ files untouched for Unreal); vite.config.js (plugin + three.js own chunk); residents.js/garden.js meshopt decoder, three-vrm lazy, nyx.vrm (22 MB, unused while nyx.glb exists) no longer shipped; main.js decor loads after residents. devDeps: gltf-transform, meshoptimizer, sharp
- Tested: build, check-town, check:data pass; headless Pixel 7 on 9 Mbps: download 31→24 MB, all residents in ~55→40 s, dist 63→31 MB, main JS 989→192 KB (+654 KB three chunk); before/after screenshots match; no page errors
- Next / unfinished: PR waits for Ruby's go; if Cloudflare's build can't load sharp it falls back to meshopt only (warning in log)

## 20/12/2026 · Claude (cloud) · Role tags on places (who can do what where)
- Changed: src/data/town-layout.json new placeActions (per building: action id, label, who = resident ids or "anyone"; e.g. den/debug_signal nyx, townlink-desk/publish_bulletin gemma, clock-bench/tune_chimes alannah); place-menu.mjs copies them to places[].actions + residents[].can; check-data.mjs validates ids. Copy for Unreal / lantern-lane untouched
- Tested: check:data, check-town, build pass; sync-unreal --check not runnable in cloud (no Alt/)
- Next / unfinished: Unreal mind reads can-list (Remote Control thread work); PR waits for Ruby's go

## 21/12/2026 · Claude (cloud) · Door awnings no longer float or cut through heads
- Changed: src/yards.js addAwning: canopy raised from 1.72 m to 2.05 m (or 0.3 m under the eaves on low buildings), depth 0.85 → 0.52 so it clears the hanging sign, two trim brackets under it; showreel trailer files in project files larobotica-trailer/ (not in repo)
- Tested: npm run build, check-town.mjs, check:data pass; headless close-ups at Lil Wayne, Kojima, GLaDOS, Moira fronts: residents' heads clear the canopy, brackets visible. Unreal not touched
- Next / unfinished: PR waits for Ruby's go; Unreal houses may need the same canopy change

## 21/12/2026 · Cursor · KayKit props and greenery (web only)
- Changed: models/props/kaykit-furniture.glb, kaykit-mixed.glb, kaykit-nature.glb plus CC0 licences; src/kaykit.js dresses yards, the sesh pavilion and town greenery; interiors.json kaykit lists on music, alchemy, newsroom, cafe, lounge, records, repair; public/credits.html
- Tested: check:data, check-town, npm run build pass; dist 30.07 → 30.32 MB; headless Chrome on 14 spots, 38 props and 49 plants, no console errors. Unreal not touched
- Next / unfinished: Ruby's go to merge; Unreal will not spawn the kaykit lists until those meshes are imported

## 21/12/2026 · Cursor · Neon city and European town block
- Changed: src/decor.js places cybercity-2099.glb and european-town-block.glb on the west paddock (clear of the lane, creek and Loop); public/credits.html (Animateria CC BY 4.0, Katydid Sketchfab Standard); src/main.js records when decor has loaded
- Tested: check:data, check-town, npm run build pass; headless Chrome desktop and 360px at midnight, both models on the ground, no console errors. Unreal not touched
- Next / unfinished: Ruby's go to merge; Unreal does not load these two GLBs

## 21/12/2026 · Cursor · Web favours, memory lines, opening story
- Changed: src/town-bonds.js, bond-session.js, bond-hud.js, memory-lines.js, town-bonds.test.js; main.js, index.html, hud.css. Hearts rise once each in-game day, cap 5, no decay
- Tested: npm test 13/13, check:data, npm run build; Playwright 1280×800 and 360×800, favour plus The Spare Chair, no console errors. Unreal not touched
- Next / unfinished: PR waits for Ruby's go; after the scene, that resident's story callback plays on the next hello

## 23/12/2026 · Cursor · Exploding Kittens table
- Changed: src/exploding-kittens.js, exploding-kittens-ai.js, exploding-kittens-ui.js, exploding-kittens.css, exploding-kittens.test.js; Cards dock + K key in index.html/main.js; CHANGELOG.md
- Tested: npm test 22/22, check:data, check-town, npm run build; Playwright 1280×800 and 360×800 entry, table, See the Future and Defuse, no console errors. Unreal not touched
- Next / unfinished: PR waits for Ruby's go; Unreal lounge does not open this web table yet

## 23/12/2026 · Cursor · Staged rooms, village outskirts, hangout props
- Changed: 15 public GLBs in models/interiors, models/decor, models/props; src/interiors.js, hangout-props.js, web-interiors.json; Homes Look inside; credits.html. Wheatley sphere left out. cybercity-2099.glb kept.
- Tested: npm test 24/24, check:data, check-town, npm run build; Playwright 1280×800 and 360×800 town, Moira's loft, Kittens table, no console errors or failed requests
- Next / unfinished: PR waits for Ruby's go; Unreal still uses its own LoopInteriors meshes

## 24/12/2026 · Codex · Crew lounge and table reactions
- Changed: src/lounge*.js, lounge.css, main.js, exploding-kittens-ui.js and package.json. Six residents move on a live portrait board, react to music, banter and props, and join the existing table. Session only.
- Tested: build, npm test 28/28, check:data and headless Chromium lounge and cards at 1280×800 and 360×800 with no console errors. Local asset subset.
- Next / unfinished: Draft review only. Full town check needs models/residents/nyx.vrm. Unreal and 3D town schedules untouched.
