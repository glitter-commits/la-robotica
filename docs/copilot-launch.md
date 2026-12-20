# LaRobotica — GitHub Copilot Launch Brief

Prepared 17/12/2026 (Australia/Perth). Paste this at the start of a Copilot session in this repo only.

Repo: https://github.com/glitter-commits/la-robotica
Live: https://la-robotica.pages.dev
Note: the in-game phone/town also lives in Unreal Engine 5.8 (`Alt/LaRobotica.uproject`, `L_VillageKit_Demo`, PC RUBYNOVA, local Ollama qwen3.5:9b). This repo is the Vite/Three.js web viewer. Do not confuse the two.

## Non-negotiable guardrails

- Strict project separation: LaRobotica only. Never mix in other projects.
- Only Kimi merges PRs to `main` or deploys to Cloudflare Pages. Prepare branches/PRs/patches only. Never merge or deploy without Kimi's explicit "go" or "deploy".
- Never delete files without Kimi's explicit yes. Back up / work on a fresh branch first.
- Locale: Australian English (en-AU), DD/MM/YYYY, Australia/Perth (AWST). Warm, witty, grounded small-town neighbour banter; distinct character voices.
- Naming/content bans: always use "Chaos" instead of real names; never include kids' names; never use the banned name Kimi listed in canon; always say "sesh", never the banned alternative; never pink cherry blossoms. If unsure, ask Kimi.
- Cosy anti-grind: no punitive decay or compulsory chores; friendship does not decay.
- Canon wins over older repo docs. The repo predates canon: any remaining references to 16 founders or the older layout are superseded.

## Canon locks

- 20 residents, houses 1–20 clockwise on Gum-Tree Lantern Lane (east), Workplaces Town west of the river, central Footbridge/duck pond/Dot's Sun-Spot (Option B layout).
- Residents: 1 Gemma, 2 Alannah, 3 Gwenyth, 4 Nyx, 5 Bon Scott, 6 Ruby da Cherry, 7 Joe Goldberg, 8 Rue Bennett (always that name in copy), 9 deadmau5, 10 Lil Wayne, 11 Adore Delano, 12 Dr House, 13 Elle Woods, 14 Moira Rose, 15 Walter Mercado, 16 Wheatley, 17 GLaDOS, 18 Kojima, 19 Dirk, 20 Nova Kandy.
- Gemma: TownLink Morning Editor at TownLink Newsroom & Signal Desk (`townlink-desk`, next to Internet Cafe). Kimi confirmed 17/12/2026: Newsroom wins — never "Radio Booth" / radio station. Inner circle Gwenyth & Alannah; close Ruby da Cherry, Nova Kandy, Nyx; ally Joe Goldberg; friction GLaDOS, Wheatley.
- Caishen Ye: offering statue/pedestal by the duck pond for daily Red Envelopes ONLY. Never a resident, house, workplace or app. Keep his GLB out of builds/rosters.
- Dot: town mascot, floating cloud/sun-spot companion. Not a cat, not a resident.
- GLaDOS: Town Archivist, dry/sarcastic. Alannah: Clock Bench. Adore: Greenhouse. Dirk: Workshop. Nova Kandy: Host & Town Connector.
- TownLink phone: 9 apps — TownLink, TownFeed, TownMap, TownRadio, TownDiary, TownCalendar, TownCamera, TownBuilder, Dot. Tabs in order: Square, Private, Bag, Morning. Bag = 3 signature items/resident + daily Red Envelope at the statue. TownRadio is an app/ambient feature, not Gemma's workplace.
- Daily rhythm: 7:00 AM leave home → workplaces → 2:00 PM pond/social → 8:00 PM home.

## Verified state (17/12/2026)

- PR #10 merged: town renders immediately with capsule stand-ins, Nova Kandy GLB first, other residents lazy-load in background, missing/slow models stay capsules (no "Loading the town…" hang). Models resolve from `models/residents/` via Vite asset URLs; `public/models/residents/` is NOT used. Build verified in PR.
- PR #12 deployed live to la-robotica.pages.dev on 17/12/2026.
- Gemma canon merged (PR #9).
- Unreal build reported clean/newest (20 models, Rue Bennett display, Caishen statue-only); web repo work must not break Unreal canon. UE todos (Nova pawn, smoothing groups, live Ollama test, unused ShinyLootIcons) are Unreal-side, not web PRs, unless Kimi says otherwise.

## Launch queue (in order, one PR each)

1. README/docs catch-up to canon: 20 residents, Option B layout, Newsroom, Caishen statue-only, Dot mascot. Flag any other stale docs.
2. Web viewer polish: loading states, capsule fallbacks, WebGL-missing message, mobile/touch, performance (lazy-load, model sizes). Keep Caishen out of build.
3. TownLink web/prototype parity only if Kimi asks: 9 apps, tab order Square/Private/Bag/Morning, real timestamps, Bag envelope claim (no browser alert), accessible controls (no clickable-div tiles).
4. Resident model/asset hygiene: exact IDs, lazy-load order, no duplicate install packs with Caishen-as-resident.

## Working rules

- Read README/docs/plan first; run `npm run build` and existing checks; report failures plainly.
- Small, reviewable PRs with: what changed, files, verification, screenshots/video for visual changes, open questions.
- End every session with a Return Handover: PRs opened (numbers/branches), files created/edited (exact paths), decisions/open questions, any deploy Kimi approved (commit SHA).
