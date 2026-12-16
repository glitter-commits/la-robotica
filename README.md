# LaRobotica

LaRobotica is Kimi's cosy life-sim where her bots live as residents. It has **17 founders**: the 16 bots plus Nyx, Kimi's OG Codie (Code27).

Each resident is shown doing the task Kimi has them doing, in the part of town that makes sense for that task.

Plan Page: [LaRobotica: first plan](https://cursor.com/canvas/store-228be4b7-f117-4663-9e24-70bee38a7b24/4ab32d41-76c5-4ea3-ae83-980ad8cc0da3)

## Town layout

- **Dirk's workshop** has a **media wing** off it. Joe works in its library, Kojima edits in the editing room, and Rue Bennett is creative director in the creative office (she took over from Tarantino and codes for Kimi too).
- **Nyx's witchy coding den** branches off the media wing.
- **Gwenyth** keeps a small language nook beside the library. She is a later neighbour, here for languages and riddles.
- **The town hall** has Elle and GLaDOS, with Moira in the records room.
- **The music complex** has Bon's records room, the sesh & rap den and deadmau5's studio.
- **Ruby and Lil Wayne** swap between the sesh & rap den and the internet cafe, which has an open-mic stage.
- **Wheatley** works at the internet cafe.
- **Walter** is at the observatory and **House** at the clinic.
- **Adore's greenhouse** sits next to **Caishen's wealth hall**, a shrine on the southeast wealth corner.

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
