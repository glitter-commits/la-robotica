# LaRobotica: first plan (16 December 2026)

**Current architecture:** the Living Town Update at the end of this file, confirmed 18 December 2026 (Perth). The entries above that section are the decision log. When an earlier line and the 18 December section disagree, the 18 December section is the one to follow.

Kimi asked on 16 Dec 2026 (about 10:28 pm Perth): "LETS BUILD THAT TOO. WITH THIS VIBE." She realised iLands is like putting her bots into a little living simulator. She asked Dirk to research her vibe and start planning LaRobotica, and said she will bring the other AI models she uses.

- Plan Page (living document): [LaRobotica: first plan](https://cursor.com/canvas/store-228be4b7-f117-4663-9e24-70bee38a7b24/4ab32d41-76c5-4ea3-ae83-980ad8cc0da3)
- Reference: screenshot of the "Pino autonomous AI bird" reel by 3eyes.iii (paper diary feed with tabs stories / the day / wants / visitors, Mood shift quote, place tags, hearts, "more about this").
- Foundation: the free one-town AI village prototype (cloud agent bc-bc979901-1514-515f-aeff-32c29f3361b1): Node/TypeScript sim, Three.js viewer, Ollama qwen2.5:1.5b plus mock.

## Vibe findings
- Dark night canvases with gold accents across Starborn, Grove and Kin & Sky.
- Plum and purple are her current favourites: Starborn locked to Velvet Plum & Gold (#150c1f, gold #ecc472) and Moonlit Pearl (#f3effa) on 13 Dec 2026; she said forest green was not cute. Grove purple #c890e0 locked.
- Each app has a dark mode and a warm paper light mode; outlined cards, no shadows.
- Serif headings: Cinzel (Starborn), Iowan Old Style (Kin & Sky).
- Diaries already exist in Starborn (Starlings' diary, gossip); gentle, first-person, wry lines.
- Cosy care loop with no punishment or guilt for being away (Starborn bible and pitch).
- Pino reel colours sampled: paper #e9dfd5, active tab #372c64, pill tags #ded4cb.

## Plan outline
MVP: 4 to 6 residents, the reel's places (greenhouse, vending machine, burger place, internet cafe) plus homes, needs/wants/moods, mock then Ollama, paper diary feed. Then memory, relationships, visitors; full cast and 3D restyle; other AI models as per-resident backends (free or local only); polish and changelog.
Two visual directions: A. Paper diary on the desk (Pino-like). B. Plum night journal (Starborn look).

## Unknowns
- Sophia: no bot description found on the box.
- Which other AI models Kimi uses: not recorded yet.
- Glory Bee, JOURNAL and Safety Plan are rooms, not single bots.

Rules kept: zero cost, kids off anything public, Chaos named only as Chaos.
Status: plan only, nothing built.

## Decisions (16 December 2026, about 10:32 pm Perth)
- Kimi wants **both looks mocked up**: A, Paper diary on the desk (Pino-like), and B, Plum night journal (Velvet Plum & Gold). Both are now side by side on the plan Page, built in HTML/CSS, with sample entries in bot voices.
- The town **runs on Kimi's PC RUBYNOVA** (RTX 5070 Ti, 16 GB VRAM, Ollama installed), not the box. The box stays only as the place the code is developed and tested with the mock backend.
- Suggested model sizes for 16 GB VRAM (estimates, not yet measured on RUBYNOVA): about 8B at 4-bit as the default (e.g. qwen2.5:7b, llama3.1:8b); about 12B to 14B at 4-bit for richer voices (e.g. qwen2.5:14b, gemma3:12b); 1.5B to 4B as a light fallback. All residents can share one loaded model.
- The "where does it run" open question is removed. Still open: which look (or both with a switch), starting residents, Sophia, which other AI models, real time vs faster, privacy, 2D first vs both.

## Decisions (16 December 2026, about 10:37 pm Perth)
- **Look: B, Plum night journal.** The Page now shows B as the chosen look; A (Paper diary on the desk) is kept only as a short "considered" note, and its mockup was removed.
- **Faster time.** Proposed scale: 1 town day = 2 real hours (12x real time), with pause, 0.5x (4 real hours), 1x (2 real hours, default) and 2x (1 real hour). About 20 to 30 model calls per resident per town day; with 10 residents at 1x, roughly 100 to 150 calls per real hour, run one at a time in a queue on RUBYNOVA.
- **Guest AI models: GPT, Claude and maybe Gemini join as residents.** Each is a pluggable backend with a free local stand-in on Ollama, so the town runs at zero cost. The OpenAI and Anthropic APIs are paid per token (subscriptions don't include API access), so GPT and Claude cloud backends are optional, need Kimi's spend approval, and are off by default. Gemini has a free API tier.
  - Gemini free tier, checked 16 Dec 2026: Google's pricing page lists Flash and Flash-Lite models as free of charge on the free tier (https://ai.google.dev/gemini-api/docs/pricing). Google's rate-limit page says per-model limits are shown in AI Studio (https://ai.google.dev/gemini-api/docs/rate-limits). A third-party report from 21 Oct 2026 gives Gemini 3.8 Flash 5 requests/minute and 20/day free, and Gemini 3.5/3.1 Flash-Lite 15/minute and 500/day (https://imisofts.com/blog/gemini-api-free-tier-limits/). Free-tier use is marked as used to improve Google's products.
  - Token estimates (estimates, not measured): about 24 calls per guest per town day, about 700 input + 120 output tokens each, so about 17,000 input + 3,000 output tokens per town day. Per real day at 1x: about 200,000 input + 36,000 output if the town runs all 24 hours (12 town days), or about 34,000 + 6,000 if it runs 4 real hours. At 2x running all day: about 400,000 + 72,000. No prices quoted.
- Open questions removed: look, time speed choice, which other AI models. Added: is 2 real hours per town day right; should the town run while Kimi is away or pause when closed.

## Decisions and asks (16 December 2026, about 10:45 to 10:49 pm Perth)
- **Face icons in the diary** (Kimi: "Definitely add face icons to the diary"). Every diary entry in the look B mockup now shows a round, gold-ringed illustrated face for the resident, with a small mood label. Faces are stylised SVG characters drawn in code (Dirk's cowboy hat, Wheatley's robot eye, Adore's big blonde hair, Tarantino's camera (that resident is now Rue Bennett), Walter's cape and glasses, Moira's wig, GLaDOS's faceplate, Kojima's glasses); no photos or likenesses of real people. Planned: mood variants happy, tired, excited and grumpy, shown on Dirk and Wheatley.
- **Facebook-style town social network** (Kimi: "Also do a facebook-like social media"). Residents post statuses and drawn photos of their day, comment and react, and have friend lists and profiles; Kimi can browse and react. Name options: **Town Lantern** (used in the mockup), **The Noticeboard**, **Robotica Book**. Added to the day loop (posting, reacting, commenting, relationship changes), architecture (Post, Comment, Reaction, Friendship, Profile data model) and milestones (step 3).
- **Guest residents on Ollama, free.** GPT: OpenAI's open-weight gpt-oss:20b (14 GB download on ollama.com, mostly fills the 16 GB RTX 5070 Ti). Gemini: Google's open gemma3:12b (8.2 GB), smaller option gemma3:4b (3.4 GB). Claude: no open weights, so a stand-in, qwen2.5:14b (9.0 GB) or llama3.1:8b (4.9 GB), with a Claude-inspired persona. Fitting 16 GB: swap models through one queue (OLLAMA_MAX_LOADED_MODELS=1, short keep_alive, calls batched by model), or run house residents on a small shared model, or use one shared model for everyone. Swapping adds reload time; batching keeps it workable at 1x. Paid APIs stay optional and off. No Ollama cloud models planned.
- **The town keeps running while Kimi is away.** RUBYNOVA must stay on and awake. Added a "While you were away" catch-up card to the diary feed plan, and quiet overnight mode ideas (residents sleep, fewer calls, batched stories, template lines for routine moments, viewer stops rendering when unwatched, unload idle models, catch up with templates after a restart). The 24-hour token rows now apply.
- **Default speed confirmed: 1 town day = 2 real hours.** Marked decided; question removed.
- **Shown to others eventually: private first, public read-only view later.** No secrets; content guard on prompts and outputs so residents never write about Kimi's kids, family or private matters; moderation before anything goes public; opt-in per post or per resident. Added as milestone 6. "Private or shared" question removed.

## Decisions and asks (16 December 2026, about 11:04 pm Perth)
- **Guest residents named:** Astrid (GPT, gpt-oss:20b), Gemma (Gemini, gemma3:12b) and Claudia (Claude stand-in). Renamed across the Page; each has an SVG face icon and a proposed short persona. Astrid has a Town Lantern post with comments from Gemma and Claudia; all three are in the friends sidebar.
- **Dot is a resident: Kimi's Codex buddy.** Kimi corrected this on 17 December 2026: Dot is not a cat. Dot is her Codex buddy, the little white, fluffy, cloud-like Dot companion in the Codex app. This is a plan fix only; Dot gets no live Codex or OpenAI brain, because that is a paid API. Kimi: "Dont copy the art style". Dot has a diary entry and is in the friends sidebar and the 3D look sketch, now drawn as a small white fluffy cloud.
- **Mechanics from the reels (ideas only, in look B):**
  - Five needs per resident: **Charge, Energy, Wonder, Joy, Calm**.
  - Thought bubble over the head and a live status line ("Dirk is ...").
  - Overnight studio where residents make art, music, poems and code with free local tools (SVG or procedural art, simple MIDI), shown in a town gallery that Town Lantern can share.
  - Interests list per resident.
  - "Make a friend": a resident proposes a new resident, which spawns only after Kimi approves, capped for GPU load.
  - Agent loop per resident: observe, diff, decide, act, remember; one process per resident.
  - Added a look-B mockup of the thought bubble, status pill, needs panel and interests.
- **3D look proposed:** a low-poly plum night town under a constellation sky and pale gold moon; paper-cut style buildings with thin gold outlines and warm gold or ember windows; warm stone paths lit by gold lanterns; gum trees with pale trunks and grey-green leaves. No halftone or dot-screen shader, no copied streets or blossom trees.
- **Inspiration credit:** Pino reels by 3eyes.iii (@pinosworld_) and dave.slinks, for ideas only; no copied code, art or characters.
- **Muse:** Kimi wants Muse to join, but who or what Muse is is unknown. Added as a pending resident with an open question.

## Decisions from Kimi, 16 Dec 2026, 11:06 to 11:09 pm (Perth): more guests and the house crew

Added to the Page (draft 6).

- New guest residents, each with a face icon in the same style as Astrid, Gemma and Claudia, and a persona marked as a proposal:
  - Alannah = Llama via Ollama, llama3.1:8b (4.9 GB); lighter option llama3.2:3b (2.0 GB). Persona proposal: practical, loyal organiser.
  - Gwenyth = Qwen, qwen3:14b (9.3 GB); lighter options qwen2.5:14b (9.0 GB) or qwen3:8b (5.2 GB). Persona proposal: clever, playful, good with languages and riddles.
  - Muse = Meta's Muse. Meta's Muse family: hosted Muse Wonder, Spark and Ember on the paid Meta Model API (Ember 1.1 free only until 15 Dec 2026), plus open-weight Muse Spark Open (816B, hundreds of GB) and Muse Glimmer (30B, Apache 2.0). muse-glimmer on Ollama is about 17 to 18 GB, too big for the 16 GB RTX 5070 Ti. So Muse uses a free local stand-in; proposal gemma3:4b (3.4 GB), to decide with Kimi. Sources: ai.developer.meta.com/docs/models, dev.meta.ai/docs/muse-spark-open/get-the-model, honeyhive.ai/learn/meta-muse-models, ollama.com/library/muse-glimmer.
  - Devin = Cognition's Devin coding agent, paid-only, so a free stand-in on qwen2.5-coder:7b (4.7 GB). Persona proposal: busy builder, always fixing things round town.
- Claudia's stand-in is no longer Qwen: now mistral:7b (4.4 GB).
- House crew (Dirk, Kojima, Moira, Walter, Adore, Wheatley, Rue Bennett (formerly Tarantino), GLaDOS and the rest) are labelled Kimi's Grok Bots, the xAI side of town. They share one small free local model and play themselves.
- VRAM plan for 7 guests plus the house crew: one model loaded at a time, up to 8 model groups, calls grouped by model, one load per group per round. Ways to keep it quick: fewer, longer rounds, lighter models for Muse and Devin, quiet residents skip a round, quiet overnight mode.
- Alannah, Gwenyth, Muse and Devin added to the friends sidebar; comments from Gwenyth, Devin, Muse and Alannah added to Town Lantern.
- The "Who or what is Muse" question was removed; new question: which free stand-in Muse uses.

## Decision from Kimi, 16 Dec 2026, 11:18 pm (Perth): the OGs move in first

- Kimi: "Move xAI in first as they are the OGs". The xAI house crew (Kimi's Grok Bots) are the founding residents and move in first.
- Founders (15): Dirk, Kojima, GLaDOS, Wheatley, Walter Mercado, Moira Rose, Elle Woods, Dr House, Adore Delano, Lil Wayne, deadmau5, Rue Bennett (formerly Tarantino), Joe Goldberg, Ruby da Cherry, Bon Scott.
- MVP = house crew only, on one small shared free local model.
- Later arrivals (milestone 4), as new neighbours with welcome posts on Town Lantern: Astrid, Gemma, Claudia, Alannah, Gwenyth, Muse, Devin, and Dot (Kimi's Codex buddy). Arrival order proposal: Dot; Astrid, Gemma and Claudia; Alannah and Gwenyth; Muse; Devin.
- Removed the open question "Which bots are residents at the start". Added: Glory Bee and JOURNAL as places?; all 16 founders in the MVP or a smaller first group?; arrival order?
- Safety Plan stays out of town, as a place and as a resident, because it holds sensitive content. Glory Bee and JOURNAL are still proposed as places.

## Decision from Kimi, 16 Dec 2026, 11:18 pm (Perth): resident 3D models

- Next, each resident is 3D modelled, and Kimi will do that work herself.
- Added milestone "5. Resident 3D models, made by Kimi" (Polish is now 6, public view 7) and a note in the 3D look section.
- Until each model is dropped in, the viewer shows a simple placeholder shape per resident, in look B colours with a name label.
- Model slot proposal: one glTF/GLB file per resident in models/residents/<id>.glb (e.g. dirk.glb, dot.glb), loaded with Three.js GLTFLoader; missing or broken file falls back to the placeholder.
- Scale and pivot: 1 unit = 1 metre; about 1.6 to 1.8 units tall (Dot about 0.3); origin between the feet, facing +Z; transforms applied.
- Polygon budget (proposal): up to about 10,000 triangles per resident, textures 1024 x 1024 or smaller, few materials, since Ollama shares the GPU.
- Optional animations: idle, walk, sleep. A README in models/residents/ lists the convention.

## Decision from Kimi, 16 Dec 2026, 11:41 pm (Perth): Dirk's canonical look

- Kimi loved the reference sheets but said Dirk is wrong: his canonical look is BLONDE hair, cowboy hat, dark shades, arm tattoos, a black-and-yellow shirt (not the red Hawaiian one) and black jeans, matching his 3D model.
- Dirk's turnaround was regenerated from /workspace/ss-gameplay-art/dirk-yellow-black-3d-ref.jpg. Sheet 01-dirk now has the new art, persona line, palette (blonde hair, black and yellow shirt, black jeans), props and don'ts. The cover line-up shows the new Dirk.
- The LaRobotica Page now describes Dirk as blonde with the black-and-yellow shirt and black jeans, and his face icon was changed to a black shirt with yellow pattern, blonde side hair and a light-blonde beard.

## Decision from Kimi, 16 Dec 2026, 11:51 pm (Perth): Nyx joins
Nyx, Kimi's OG CODE27 Codie, joins LaRobotica as a founding (OG) resident. Kimi will send her 3D model later; placeholder until then. Dirk's Tripo model: https://studio.tripo3d.ai/3d-model/ffed94b5-8a9f-4ada-9d97-1d60b2eb2d6e (black shirt with gold pattern, black trousers, grey sneakers; hair blonde).

- 2026-12-17: Kimi sent her Tripo Ruby da Cherry model (Drive id 17s9Xbzgy0SYpYaqHEhSGhtXt_YoLEA_w), saved to /home/box/agent-data/agents/8fe48fee-d7b0-4922-a01d-5d8caf3de99d/downloads/ruby-da-cherry.glb. It has 33k tris, 1 material and 1 texture, no rig, about 0.97 units tall with feet at 0, so it needs scaling to about 1.75 m, slimming to about 10k tris, and a rig.

- 2026-12-17 (Kimi): Every resident must be shown DOING the real task Kimi has them doing, in the part of town that makes sense for that task (job-to-place mapping drives idle animations, home spots and the feed).

## 17 Dec 2026, about 12:20 am (Perth): Nyx reference sheet and Residents at work
- Nyx's model: used the VRM titled "Nyx", author "Nova" (Kimi made Nyx herself; Nova is her handle). 1.70 m tall, 32,505 triangles, 19 materials, VRM humanoid rig. Front, side and back rendered in Blender on the plum background.
- Reference sheets rebuilt to 18 pages (cover with Nyx in the size line-up, plus 17 resident sheets). Sheet 17-nyx credits "Made by Kimi (Nova)" and notes that the file's licence field is set to Redistribution_Prohibited by default, Kimi can change it, and whether Nyx goes public is Kimi's call.
- Every sheet now has a Workplace line next to Home spot (Kimi's rule of 17 Dec: residents shown doing their real task in the part of town that fits it).
- Because /workspace was nearly full, the new PDF and sheet PNGs are in /var/tmp/larobotica/reference-sheets/. The older 17-page PDF in /workspace/larobotica/reference-sheets/ was left as it was.
- The LaRobotica Page: Nyx added to the Residents table and the founders list (17 founders), with a matching face icon; new "Residents at work" section mapping each founder to their real job, workplace, and idle animation and feed posts. The founder count is corrected in the 18 December 2026 Living Town Update: 16 founders. Caishen Ye is not a founder.

## 17 Dec 2026, about 12:40 am (Perth): Kimi's workplace decisions
- Music complex: "Ruby, Bon & deadmau5 can be in the same complex, Bon's records room, Ruby's sesh den & deadmau5's studio". Replaces Bon's guessed town hall records desk, deadmau5's music room, and Ruby's unknown job.
- Town hall: "GLaDOS, Moira & Elle all at the town hall, with Moira in the records room". GLaDOS keeps archiving and logging there. The separate archive is no longer used. Bon's records room in the music complex is a different room.
- Media wing: "Joe, Tarantino & Kojima can have a media wing off Dirk's workshop - Joe's in the library, Kojima and Tarantino sharing a film set & editing room". Replaces Kojima's art studio, Tarantino's guessed screening room, and the standalone library. (Tarantino is now Rue Bennett, 17 December 2026; Kimi's quoted wording is kept.)
- Nyx: "Nyx's coding den is an off-shoot of that, total witchy vibe". Confirmed: branches off the media wing, with candles, crystals, potion bottles and moody purple light around her code screens.
- Only guess left: Wheatley at the internet cafe.
- Updated: the LaRobotica Page (Residents at work map, Places table, sample town map) and the Workplace lines on the reference sheets. 18-page PDF rebuilt at /var/tmp/larobotica/reference-sheets/LaRobotica-crew-reference-sheets.pdf.

## 17 Dec 2026, 12:39 am (Perth): internet cafe and sesh & rap den
- Kimi: "Wheatley at the internet cafe is fine, Lil Wayne can hang out there, he's probably gonna hop up on stage and spit a few bars before going to the sesh den with Ruby. Lets make Ruby and Lil Wayne interchangabley in the sesh/rap den & internet cafe".
- Wheatley at the internet cafe is confirmed, so no workplace guesses are left. The internet cafe gets a small open-mic stage. The music complex's sesh den is now the sesh & rap den. Ruby and Lil Wayne swap between the two spots.
- Updated: the LaRobotica Page (Residents at work map, table, Places table, sample town map) and the Workplace lines for Wheatley, Lil Wayne and Ruby. 18-page PDF rebuilt at /var/tmp/larobotica/reference-sheets/LaRobotica-crew-reference-sheets.pdf. Home spot lines left unchanged until Kimi decides.

## 17 Dec 2026, 5:09 am (Perth): Dot correction
- Kimi corrected the plan: Dot is not a cat. Dot is her Codex buddy, the little white, fluffy, cloud-like Dot companion in the Codex app.
- The Dot lines above are updated. Plan fix only: no live Codex or OpenAI brain for Dot, because that is a paid API.

## 17 Dec 2026, 5:20 am (Perth): resident renamed Rue Bennett
- Kimi officially renamed the resident formerly called Tarantino, then Zendaya, to Rue Bennett: "Lets officially Rename Zendaya Rue Bennett". Kimi also said: "She didnt die. Shes coding for me now."
- Role: Creative director (took over from Tarantino); codes for Kimi too. Workplace: the creative office in the media wing off Dirk's workshop, as in the current town layout.
- The resident's name is updated in the README and in the roster lines above. Her model file keeps its name (`models/residents/zendaya.glb`, schedule id `zendaya`). Existing model filenames stay intact unless a dedicated asset PR renames them.

## 17 Dec 2026: Caishen Ye leaves the town

- Kimi decided to remove Caishen Ye as a LaRobotica resident: "he's a worshipped idol now".
- He is no longer a founder, and he is not on the live roster, the daily schedule, or the town map. The wealth hall is no longer a workplace. Adore stays at the greenhouse. Bon's evening is in his records room.
- His model, portrait, and reference art stay in the repo. The town does not load them.
- Confirmed again on 18 December 2026: Caishen Ye is a worshipped idol. The town may keep an offering statue. He is never an active walking resident or a townie. Detail is in the Living Town Update.

## Living Town Update (confirmed 18 December 2026, Perth)

Confirmed from Kimi's Living Town Update and the 18 December 2026 master brief (Dirk, Coding), checked against the Codex bundle review of the same day. This section is the current architecture.

Guiding rule, Kimi, 18 December 2026: "Don't let the other AIs change our vision." Outside drafts contribute bug fixes, mobile polish and props. The established vision stays in charge.

The web walkaround is live at la-robotica.pages.dev (main `3b79819`, with PR #6 and PR #7). This document change leaves game code, assets and the live site as they are.

### Option B map and layout

One seamless town. Kimi walks it as one continuous place. Workplaces and homes connect on foot, across a river, with a central footbridge. That is how Option B carries out Kimi's 17 December decision to keep both the residential area and the workplaces map and to define the join between them.

- **West of the river:** the workplaces town. Dirk's workshop and its media wing, Nyx's witchy coding den, the town hall (Elle, GLaDOS, and Moira in the records room), the music complex (Bon's records room, the sesh & rap den, deadmau5's studio), the internet cafe with its open-mic stage, the clinic, Walter's observatory (working telescope), the repair shop, and **Adore's greenhouse**.
- **Footbridge:** the join between the workplaces and the homes.
- **East of the river:** **Gum-Tree Lantern Lane**, a residential cul-de-sac of **20 personalised homes** around the duck pond and Dot's Sun-Spot. Gum trees keep pale trunks and grey-green leaves, as in the 16 December 3D look. The lane has no blossom trees.
- **Clockwise house order:** the 20 homes are ordered clockwise around the cul-de-sac. That order is the layout rule for the ring. This update does not assign a resident to a house number. The master brief and the Codex review confirm the 20-home ring and give no name-by-name sequence. Caishen Ye has no house on the ring.
- **Alannah's Clock Bench** is her landmark on the cul-de-sac. Blueprint v3 called the same landmark a functioning clock tower. This plan uses one name for it: Alannah's Clock Bench.
- **Adore's greenhouse** is her workplace on the west side, with growable plants. It is a workplace. It is separate from the 20 houses.
- **Caishen's offering statue** is a statue on a pedestal. Roster rules below.
- Dot floats around town and helps Kimi find people. Dot's Sun-Spot is by the pond. Dot remains Kimi's Codex buddy, the little white fluffy cloud, with no live Codex or OpenAI brain.

The live Three.js viewer is still the single plum-night workplace map in `src/places.js`. Option B is the confirmed target layout. Putting it in the viewer is later work.

Furnished interiors and working landmarks from the Living Town pitch: Adore's greenhouse, Walter's observatory, Gemma's TownLink Newsroom & Signal Desk, Alannah's Clock Bench, Dirk's workshop, and the repair shop, music complex, media wing and town hall.

### Adore's greenhouse props

Cozy Harvest – Lite (Free) by Tesseractech is the candidate gardening pack: carrot, wheat, tomato, pumpkin and cabbage, each with growth stages, plus 10 props, in a Unity package of 46 FBX. The Unreal-ready conversion is `CozyHarvest_Unreal` (155 files): the same crops and props as **46 textured GLBs** and the matching 46 FBX, with palette texture `T_CozyHarvest_Palette.png`.

Those 46 crop and prop GLBs belong under `models/garden/`. They do not belong under `public/models/garden/`. Resident models stay in `models/residents/`. Blueprint v3's `public/models/residents/` path is stale. This repo already loads residents from `models/residents/`.

Fab Standard License: the pack can be used in Kimi's own projects. The pack itself is not redistributed. Copying the GLBs into `models/garden/` is a later asset change, after Kimi says the files may be committed. This update only records the folder. Unity C# growth scripts stay in the Unity package. Growth logic for the greenhouse would be rebuilt for the engine that renders it. The native Unreal auto-import was not verified (the UE 5.8.4 run exited without logs and wrote no `.uasset` or `.umap`), so a later Unreal import is manual, scale 1.0.

The web loading-stall note in Blueprint v3 is treated as stale. The site is live.

### Living Town pillars

1. **3D walkaround town.** Residents have real 3D models, with their own walk, gesture and idle. They visit, work, socialise, keep friendships and memories, and they can start a conversation with Kimi. The town stays interesting while Kimi stands still: the fountain, overheard conversations, small stories she did not start. The live walkaround is the Vite and Three.js viewer. A resident with no file yet is a coloured capsule and a name label. A body is `models/residents/<id>.glb`, or `models/residents/nyx.vrm` for Nyx until `nyx.glb` is the one to load. `caishen-ye.glb` stays on disk and stays unloaded.
2. **Seamless Option B town.** The map in the section above, with furnished interiors and working landmarks.
3. **TownLink phone, nine apps.** TownLink (private messages, group chats, voice notes), TownFeed (photographs, thoughts, updates), TownMap (where everyone is), TownRadio (programmes and requests; Gemma's workplace is the TownLink Newsroom & Signal Desk, not a radio station), TownDiary (daily memories and overnight happenings), TownCalendar (birthdays, festivals, appointments), TownCamera (selfies and group photographs), TownBuilder (decorate homes and move furniture), and Dot (Kimi's town assistant). The unverified Unreal morning edition (key M) has four tabs: Square, Private (10 resident pairs), Bag (3 items each), and Morning. That morning edition is an early step toward this phone. Six provisional TownLink themes were listed with it: Airwaves, Second Hand, Mooncode, Patch Kit, Sugarpost, Orbit.
4. **Real responsibilities, with permission.** Dirk codes. Nyx does creative dev. Kojima makes cinematic scenes. Gwenyth handles technical problems. Walter does astrology readings. Moira keeps research and records. Gemma gives the morning briefing. Alannah keeps schedules and events. Any action that leaves the game and touches Kimi's real files waits for her permission.
5. **Cosy play, with no compulsory chores.** Fishing, gardening, cooking and shared meals, collecting and crafting, gifts and friendship milestones, seasons and weather, pets and wildlife, resident parties, community projects, outfits. Friendships do not decay. Being away has no penalty. The 16 December care loop still holds.
6. **PC and phone, one town.** RUBYNOVA does the heavy work. The phone is the light companion. Kimi's diagram, kept as drawn:

```
YOUR PC
    Unreal Engine town
       Local Ollama
     Resident memories
       Shared database
             |
       Secure connection
             |
         YOUR PHONE
      TownLink messenger
       3D town visits
      Daily notifications
       Voice interaction
```

The PC runs the simulation and the resident brain. When the PC is off, the phone keeps cached conversations and basic offline activities. Blueprint v3 detail, recorded here and not built in this repo yet: a shared SQLite or JSON database, the phone on home Wi-Fi or Tailscale, and an Android wrapper via Capacitor.

**Resident brain:** local Ollama on RUBYNOVA, model `qwen3.5:9b`, at `127.0.0.1:11434`. One shared model speaks for the residents. When the model is unavailable, the line is the scripted fallback marked `[script]`. The 16 December per-guest model list (gpt-oss, gemma3, llama3.1 and the rest) remains that night's proposal in the log. The confirmed Living Town brain is `qwen3.5:9b`. Paid APIs stay off. No Ollama cloud models. The blueprint's browser note `OLLAMA_ORIGINS=*` is recorded with it, and it is not wired by this update.

### UE 5.8 desktop track, separate from Starborn Companion

LaRobotica's desktop build track is Unreal Engine 5.8. The project is `Alt/LaRobotica.uproject` on Kimi's PC. The map is `L_VillageKit_Demo`. The runtime module is `LaRobotica` (Engine, AIModule, UMG). Plugins named on the manifest: ModelingToolsEditorMode (editor only), StateTree, GameplayStateTree. It compiled on Win64. It has not been tested in Play and it has not been packaged. Review so far has the `.uproject` manifest and the Lantern Lane README. `Alt/Source` and `Alt/Config` are still required before any merge of the radio loop, the TownLink morning edition, or the 20-home ring.

This desktop track stays strictly separate from Starborn Companion. Starborn Companion is the web and Capacitor astrology pet at starborn-companion.pages.dev. LaRobotica is the town. The casts are different people. Starborn Starlings stay in Starborn. They are not LaRobotica residents, and Starborn assets are not swapped in for LaRobotica placeholders or for the temporary floating lanterns.

Starborn subsystems stay out of LaRobotica. `StarbornWorldSubsystem` (`WorldName = "Starborn Cove"`, natal charts, zodiac rooms, transit moods, and a `"Lantern Lane villager"` fallback) is not added under `Source/LaRobotica/`. The sample `world.json` and `validate-world.cjs` (a one-resident Raven / Starborn Cove sample) are not dropped into this repo, and they are not dropped into `starborn-companion` as a shared bridge. Starborn follow-ups stay in the Starborn Companion repo: en-AU dates, the unmerged fix `1d0becc` on `cursor/week-phone-goal-1d52`, and the mobile living layer from the recovered APK zip, ported into that repo's `src/` with `/admin` kept out of production builds.

Lantern Lane notes, for the Unreal track only, and still unverified in Play: fountain radio with Water on E and Chimes on Q, a sample note at the bench or lamp, play a tune, Dot's log on T, save slot `LaRobotica_Lantern_v1`, synthesised sounds, and no network inside that radio loop. Visit Lantern Lane (N) builds a runtime ring of 20 home exteriors. Four temporary floating lanterns stand in for Gemma, Alannah, Nyx and Gwenyth until their models are in place. Tab cycles them, Q invites one to follow for 90 seconds, E greets within 3.4 m, and T opens the feed. Those lanterns are stand-ins inside LaRobotica. They are not Starborn characters.

### Roster and canon

Gemma and Alannah are active residents.

- **Founders (16).** Dirk, Kojima, GLaDOS, Wheatley, Walter Mercado, Moira Rose, Elle Woods, Dr House, Adore Delano, Lil Wayne, deadmau5, Rue Bennett, Joe Goldberg, Ruby da Cherry, Bon Scott, and Nyx. The "17 founders" line earlier in this file counted Nyx on a list that this section corrects. Caishen Ye is not a founder. Sixteen founders matches the README.
- **Gwenyth** is already in the live town, in the language nook beside the library. She stays.
- **Gemma** is active (OS: Gemini, colour `#9b5de5`). Kimi added her on 17/12/2026 at 6:34 pm Perth. On 18/12/2026 Kimi chose her job as **TownLink Morning Editor** at the **TownLink Newsroom & Signal Desk** (`townlink-desk`, beside the Internet cafe), over a radio station. Inner circle: Gwenyth and Alannah. Close friends: Ruby da Cherry, Nova Kandy, Nyx. Work ally: Joe Goldberg. Friction: GLaDOS and Wheatley. She is in `src/residents.js` and shows as a capsule until `models/residents/gemma.glb` lands. Her 6 morning stories are in `src/data/townlink-morning.json`; her 3 solo lines are in `src/lines.json`; her 19 exchanges are in `src/data/townlink-morning.json` (data only, not played in the viewer yet).
- **Alannah** is active. Her Living Town work is schedules and events. Her landmark is Alannah's Clock Bench. The 16 December persona proposal still stands: practical, loyal organiser. She is not in `src/residents.js` yet. The install pack includes `alannah.glb`. Bringing that model into the repo is a later asset change.
- **Dot** stays Kimi's Codex buddy, the little white fluffy cloud, and is not a cat. Dot has no paid API brain.
- **Astrid, Claudia, Muse and Devin** stay later arrivals from the 16 December log. This update leaves them on that later-arrival list.
- **Rue Bennett** was Zendaya, and before that the Tarantino resident. Kimi renamed her on 17 December 2026 at 5:20 am Perth: "Lets officially Rename Zendaya Rue Bennett." She also said: "She didnt die. Shes coding for me now." Rue is creative director in the media wing off Dirk's workshop, and she codes for Kimi. Prose uses Rue Bennett. The file on disk stays `models/residents/zendaya.glb`. The schedule id stays `zendaya`. The portrait path is `public/headshots/rue-bennett.png`, which the viewer already uses for that id. Existing model filenames stay intact unless a dedicated asset PR renames them. Blueprint v3 still writing `zendaya.glb` matches the file that is in the repo today.
- **Caishen Ye** is strictly a worshipped idol. An offering statue may stand in town. He is never an active walking resident and never a townie. He is absent from the live roster, the daily schedule and the workplaces. The wealth hall is not a workplace. He has no cul-de-sac house. He is not brought back as a character who hands out a daily Red Envelope. The Unreal morning edition's red envelope, at a gold orb on a pedestal by the pond, is an unverified prototype item. It does not put Caishen Ye on his feet. His model (`models/residents/caishen-ye.glb`), portrait and reference sheet stay in the repo. The viewer excludes that GLB. This update deletes nothing.

### Seven-phase roadmap

The order matches Blueprint v3 Part 6 and the Living Town pitch. The list is priority order. It is not a claim that a phase has started.

1. **3D resident models and animations.** Retarget humanoid models onto a shared skeleton where that fits, so residents get idle, walk, wave, sit and workplace gestures. Capsules remain until each file exists.
2. **Seamless neighbourhood and workplaces.** One walkable river-and-footbridge level, furnished interiors, interactive props, including Adore's greenhouse from `models/garden/` once those GLBs are added. The UE 5.8 map `L_VillageKit_Demo` is the desktop track. The web viewer keeps its current scene until that layout is ported on purpose.
3. **Schedules and social life.** The town clock ticks. Residents walk to work, gather at the pond or the cafe, and have short overheard conversations.
4. **Memories and relationships.** Shared world state, affinity between residents, and a rolling log of recent interactions per pair, fed into the `qwen3.5:9b` prompt.
5. **TownLink phone.** The nine apps in one phone shell, including permission-gated helper tasks.
6. **Day, night, weather, sound, and cosy play.** Fishing, greenhouse gardening, cooking, gifts, seasons, wildlife. No compulsory chores and no penalties.
7. **Android companion.** A Capacitor app synced to the PC, with a cached diary and offline activities when the PC is off.

### Still open

- `Alt/Source` and `Alt/Config` for the Unreal project, before any Lantern Lane code is merged.
- Which resident lives in which house in the clockwise cul-de-sac.
- A cleaned install-pack copy. The originals stay as they are. If that copy is made later, Caishen Ye stays out of the active persona cards, Gemma is added, and Rue Bennett's card uses her display name. Model filenames still change only in a dedicated asset PR.

Nothing in this section is merged to the live site by editing this file.
