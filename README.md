# LaRobotica

LaRobotica is Kimi's cosy 20-resident town sim. This repo is the Vite/Three.js web viewer; the in-game town and TownLink phone also live in Unreal Engine 5.8. Do not confuse the two builds.

Live: https://la-robotica.pages.dev

Canon wins over older repo docs. This README was brought up to date with canon on 17/12/2026; earlier descriptions of 16 founders and an older town layout are superseded.

## Canon

- **20 residents**, houses 1–20 clockwise on Gum-Tree Lantern Lane: 1 Gemma, 2 Alannah, 3 Gwenyth, 4 Nyx, 5 Bon Scott, 6 Ruby da Cherry, 7 Joe Goldberg, 8 Rue Bennett, 9 deadmau5, 10 Lil Wayne, 11 Adore Delano, 12 Dr House, 13 Elle Woods, 14 Moira Rose, 15 Walter Mercado, 16 Wheatley, 17 GLaDOS, 18 Kojima, 19 Dirk, 20 Nova Kandy.
- **Gemma** is TownLink Morning Editor at the **TownLink Newsroom & Signal Desk** (`townlink-desk`, next to the Internet Cafe). She does not work at a radio booth or radio station.
- **Caishen Ye** is strictly an offering statue/pedestal by the duck pond for daily Red Envelopes — never a resident, house, workplace or app.
- **Dot** is the town mascot: a floating cloud/sun-spot companion at Dot's Sun-Spot. Not a cat, not a resident.
- **GLaDOS** is Town Archivist (dry and sarcastic). **Alannah** works at Alannah's Clock Bench, **Adore Delano** runs Adore's Greenhouse, **Dirk** is Workshop Maker at Dirk's Workshop, and **Nova Kandy** is Host & Town Connector.
- Cosy anti-grind: no punitive decay or compulsory chores; friendship does not decay.

## Town layout (Option B)

- **West, Workplaces Town:** Dirk's Workshop, Alannah's Clock Bench, Adore's Greenhouse, Internet Cafe, TownLink Newsroom & Signal Desk.
- **Centre:** Footbridge, Duck Pond, Dot's Sun-Spot, Caishen Ye's Red Envelope Offering Statue.
- **East, Gum-Tree Lantern Lane:** 20 homes clockwise around the cul-de-sac.

Daily rhythm: 7:00 AM leave home → workplaces → 2:00 PM central pond/social → 8:00 PM return home.

## TownLink phone

9 apps: TownLink, TownFeed, TownMap, TownRadio, TownDiary, TownCalendar, TownCamera, TownBuilder, Dot. TownRadio is an app/ambient feature, not Gemma's workplace.

TownLink tabs, in canon order: **Square** (town news/weather/statue sightings), **Private** (two-resident DMs), **Bag** (3 signature items per resident, plus the daily Red Envelope), **Morning** (daily front-page story edited by Gemma).

## Deploy state

- PR #10 (lazy-load) merged: the town renders immediately with capsule stand-ins, Nova Kandy's GLB loads first, and other residents lazy-load in the background; missing or slow models stay capsules.
- PR #12 deployed live to https://la-robotica.pages.dev on 17/12/2026.
- Only Kimi merges PRs to `main` or deploys. Prepare branches and PRs only.

See [docs/copilot-launch.md](docs/copilot-launch.md) for the Copilot launch brief and working rules.

## Model spec

- 1 unit = 1 m.
- Residents are about 1.75 m tall.
- Origin between the feet, facing +Z.
- About 10k triangles per resident.
- Textures 1024 x 1024 or smaller.

One file per resident goes in `models/residents/`.

## What's here

| Path | Contents |
| --- | --- |
| `docs/plan.md` | The LaRobotica plan and decision log |
| `docs/copilot-launch.md` | GitHub Copilot launch brief: canon locks, guardrails and working rules |
| `docs/reference-sheets/` | 3D modelling reference sheets: cover, one per resident, the 18-page PDF, and Nyx renders |
| `models/residents/nova-kandy.glb` | Nova Kandy, rigged, with idle, walk, run and wave |
| `models/residents/ruby-da-cherry.glb` | Ruby da Cherry, scaled, decimated and rigged |
| `models/residents/nyx.vrm` | Nyx. Made by Kimi (Nova) |
| `index.html`, `src/` | Plum-night town viewer (Vite and Three.js) |
| `art/tripo-refs/` | Tripo-ready front reference images |
| `art/ruby-renders/` | Ruby da Cherry renders: front, side, back and test pose |

Nyx's model is credited: **Made by Kimi (Nova)**.

## Run the town locally

The viewer is a static site. It needs Node.js 20 or newer. There are no API keys and no paid services.

```bash
npm install
npm run dev
```

Open the URL Vite prints, usually http://127.0.0.1:5173. Nova Kandy stands in the plaza. WASD or the arrow keys walk her, Shift runs, and E waves. Walk up to a resident and press E to hear a line. The camera follows her. A clock in the corner runs a full day in about eight minutes. On a phone, a stick, Run, and Wave (or Talk) appear on screen.

`npm run build` writes the static site to `dist/`. `npm run preview` serves that build.

## Add a resident

The people already in town are the list in `src/residents.js`. Each one has an id, a display name, a job, a colour, a small work gesture, and a workplace from `src/places.js`.

To give someone a body, drop `models/residents/<id>.glb` into the repo. One unit is one metre, the origin sits between the feet, and the model faces +Z. The town picks that file up on its own. No code change. Until the file is there, they are a coloured capsule with a floating name. Nyx also loads from `models/residents/nyx.vrm` when `nyx.glb` is not there yet.

To add a new person:

1. Give them a workplace in `src/places.js` if they need a new building.
2. Add a row in `src/residents.js` with their id, name, job, colour, gesture, and building.
3. Add three kind lines under that id in `src/lines.json`.

Nova Kandy is the character Kimi controls. Her clips are idle, walk, run and wave.
