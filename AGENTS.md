# LaRobotica: rules for every AI

Ruby (also Kimi, Nova) builds LaRobotica with lots of AIs: Claude, Cursor, ChatGPT/Codex, Gemini and GitHub Copilot. When one runs out of usage, the next picks up. This file is the shared rulebook so nobody undoes anyone else's work. If you are an AI working in this repo, follow it.

## 1. The handover file (most important rule)

There is **one** handover file: [HANDOVER.md](HANDOVER.md) at the repo root. Every AI reads it and adds to it. No separate summaries anywhere else.

- **Before you start:** read `HANDOVER.md`. Newest entry is at the bottom.
- **After every finished task or change, before you tell Ruby it's done:** append an entry to the bottom. Don't wait until the end, because many AIs can't see their own usage and get cut off.
- Entry format, **5 lines max**:

      ## DD/MM/YYYY · <which AI> · <short title>
      - Changed: what and where (files/folders)
      - Tested: what you checked, or "not tested"
      - Next / unfinished: where you stopped

- Only ever **append**. Never edit or delete earlier entries.
- AIs that can't open the repo (web chats): Ruby can paste the link https://github.com/glitter-commits/la-robotica/blob/main/HANDOVER.md and paste your entry back in.

## 2. What the project is

- **Unreal is the main game.** Project: `Alt/LaRobotica.uproject` (Unreal 5.8) on Ruby's PC, inside her local checkout. Open map `L_VillageKit_Demo` and press Play. The town is built at runtime. Leave the original project on D: untouched.
- **The web version is a simple preview** (Vite + Three.js, `index.html` + `src/`), live at https://la-robotica.pages.dev/.
- **Both read the same data** in `src/data/`:
  - `lantern-lane.json`: who lives in which house
  - `town-layout.json`: buildings, Unreal site groups (`unrealSites`, keep the order; each group's first member anchors placement), crop order, Chill Spot hours
  - `town-schedule.json`, `townlink-morning.json`, `townlinkCopy.json`
- Sync data into Unreal and check it:

      node scripts/sync-unreal.mjs
      node scripts/sync-unreal.mjs --check
      node scripts/check-town.mjs
      npm run build        (npm.cmd run build on Windows PowerShell)

  Restart Unreal to reload data. Browser saves and Unreal saves are separate.

## 3. Unreal: one AI at a time

- **Only one AI edits the Unreal `Alt` project at a time.** If the handover says another AI is mid-task in Unreal, don't touch it. Ask Ruby.
- **Back up before editing:** copy each file you change to `<name>.bak-DDMMYYYY` first.
- **Close Unreal before compiling.**
- **Never delete files.** Rename or move to a backup instead.
- **Don't overwrite newer work.** `Source/LaRobotica/LanternLane.cpp` and `LanternHUD.h` get edited by several AIs. Check the file's date and the handover first, and merge your change into the newest version rather than pasting an old copy over it.

## 4. Git and deploying

- **Never merge to `main` or deploy without Ruby's explicit "go" / "deploy".** Every merge to `main` goes live automatically on Cloudflare Pages.
- Work on a branch and open a pull request. Ruby merges, or says "go".
- **Don't commit** private assets, backups (`*.bak*`), zips, the Unreal `Alt/` project, or large models. Ask first if a new file is over about 20 MB.
- Credit outside models (licence and author) in the credits page when you add them.

## 5. House rules

- Dates are Australian: **DD/MM/YYYY**.
- Say **"Chaos"** only (not other forms).
- **No kids' names** anywhere.
- Never use **"Kimba"**.
- Say **"sesh"**, not "bongs".
- **No pink cherry blossoms.**
- Keep **Starborn** (the astrology pet app) completely separate. It has its own repo. Don't mention or mix it in here.

## 6. Canon (characters and world)

- **Confirm canon with Ruby.** Some "canon" files were written by other AIs and aren't verified. If you're unsure, ask; don't invent.
- **House numbers are changeable data,** not fixed canon. Residents move. Read `lantern-lane.json`, don't hard-code houses.
- **Gwenyth is Qwen.**
- **Rue Bennett's id stays `zendaya`.**
- Caishen Ye is a statue only.
- Nova Kandy is the web player.

## Files that point here

`CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` and `.cursor/rules/larobotica.mdc` all point to this file. Edit the rules **here** only.
