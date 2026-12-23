# LaRobotica changelog

What has landed in LaRobotica, newest first. Dates are Australia/Perth (AWST), the days the work joined `main` or was finished.

## 23 December 2026

### Staged rooms, village outskirts and hangout props

- The web preview lazy-loads seven resident rooms (Kojima, Dirk, Dr House, Walter, Nova, Gemma and Moira) from Homes and from the Loop doors. Furniture and cookies dress those rooms.
- The south outskirts gain the full village buildings pack, the hand-painted shop and the medieval houses pack. Cafe and sesh tables get the meal, sandwich and cookie props.
- CyberCity_2099_V2 was compared with the existing west-paddock city and left unchanged. The Wheatley personality sphere stays out of the public repo.

### Exploding Kittens table

- The web preview gains a Cards dock button (and the K key) that opens a dark tabletop of Exploding Kittens in Nova's lounge style. Nova plays against two or three bots: Nyx, GLaDOS and Wheatley.
- The core deck is in: Exploding Kitten, Defuse with a chosen reinsert depth, Skip, Attack, See the Future, Shuffle, Nope, Favor, and matching cat pairs. Best win streak is kept in the browser.

## 18 December 2026

### Still in progress

- Pull request #10 shows the plaza straight away with stand-in capsules, loads Nova Kandy's model first and then the other residents one at a time, and shows a short message in browsers without WebGL. It is open and waiting for review.
- Gemma shows as a capsule in the live town until `gemma.glb` is added to the repository.
- Adore's Greenhouse gets a CozyHarvest garden: six soil beds of tomato, cabbage, carrot, pumpkin and wheat, with a scarecrow, crate, barrel, bucket, watering can and sign. Crops move forward one growth stage a day and never wither. The models load after Nova Kandy. It is on its own branch and waiting for review.

## 17 December 2026

### Gemma and the TownLink Newsroom

- Gemma, the Gemini resident, joins the live town as TownLink Morning Editor at the new TownLink Newsroom & Signal Desk, near the Internet Cafe. Pull request #9.
- Gemma's 3D model was built locally in Blender from four turnaround views (1.70 m tall, about 24,000 triangles, a 2048 px texture). It is a static, unrigged mesh for now, like Alannah's.
- Gemma was added to Town Chat and to page 6 of the character sheet.

### Living Town Update recorded in the plan

- The plan records Option B, a seamless town: workplaces west of the river, a footbridge, and Gum-Tree Lantern Lane leading to a 20-house cul-de-sac. Pull request #8.
- The six Living Town pillars are written down, including the 3D walkaround, the link between the town on the PC and TownLink on the phone, and local Ollama as the residents' brain.
- Later the same day, three map previews were drawn up for choosing a layout: the original map as it is, a seamless town joined to the cul-de-sac, and two linked zones.

### Caishen Ye removed from the live town

- Caishen Ye was removed from the roster, dialogue, daily schedule, home map and minimap. The wealth hall is no longer a workplace. Pull request #7.
- Caishen Ye was also taken out of TownLink, Town Chat and the character sheet.

### Phone layout

- On narrow phones the phone HUD and the minimap now sit side by side without overlapping. Pull request #6.

### Town Chat, TownLink and Alannah

- Alannah's 3D model was textured locally in Blender and added to page 6 of the character sheet.
- Town Chat (`town-chat.ps1`) with persona cards for the residents was installed on the PC and checked with a live test chat between Dirk and Kojima on local Ollama.
- TownLink, a phone messenger for the town, was built with resident-inspired skins, an app gallery, the residents list and test chats written by a local model. It was installed on the PC.

### Town build

- The town is about twice as wide, with a cobbled plaza, tree-lined avenues, pitched roofs, name signs and a yard for each job. String lights come on after dusk. Strafing now follows the camera. Pull request #5.

## 16 December 2026

### First walkaround town

- A first playable town: Nova Kandy walks a plum-night plaza with placeholder buildings, lanterns and a moon. Pull request #3.
- The workplaces from the plan were built around the plaza, the sky runs a full day, and the residents spawn at their workplaces. Pull request #4.

### Plan corrections

- Dot is described as the Codex buddy, a little white fluffy cloud. Pull request #1.
- The resident formerly called Tarantino, then Zendaya, is now Rue Bennett, the creative director. Pull request #2.
