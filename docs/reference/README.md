# Reference material

Everything from the project's shared files that the game's design, lore and art came from, copied here on 2026-12-20 so the repository alone holds what a new developer or AI tool needs (D90). Nothing in this folder was rewritten: text files are copied as they are, and the planning docs are exported word for word from the project's Claude Docs.

**This folder is reference, not the game.** The game reads only `lore/` at the repository root. Where something here disagrees with the code, `lore/`, `docs/PROGRESS.md` or `docs/DECISIONS.md`, those win: they are newer. Most planning docs below are drafts or proposals from the day they were written; their final form is in DECISIONS.md.

## What is where

| Folder | What it holds | Status |
| --- | --- | --- |
| `lore/entries/` | Dave's lore, short form: Ejdrad, magic, history, divine genesis, the Unfinished God, realms and factions, weapon skills | Canon text by Dave. The game's `lore/world/core.md` is built from it |
| `lore/archive-full-v1/` | The same seven entries in their first, long version | Archive, kept for detail |
| `lore/realms/` | The five realms (Aurelith, Valdren, Veyrath, Elaris, Vaelora) and their diplomatic relations | Dave's text. Names, size, wealth and magic policy are marked provisional in it. The game's version is `lore/realms.yaml` |
| `lore/game-rules.md` | The engine-owned rules list (numbers, tables, yes/no rules), marking what Dave has decided and what is still open | Planning list from 2026-12-15; decided rules are in DECISIONS.md and `lore/*.yaml` |
| `lore/engine-vs-lore-proposal.md`, `lore/world-entry-proposal.md` | How the lore splits between engine tables and AI text; the world core proposal | Proposals, settled in D54 (B3) and later decisions |
| `lore/year-options-proposal-village-later.md` | Village options proposed for later | Proposal, not built |
| `traits/` | Traits: seeds, evolution and the gods (the doc export, Dave's saved .docx, and a Markdown conversion of the .docx), plus the traits audit | Design brainstorm; only seed traits and evolution are planned now (PROGRESS build order, point 4) |
| `planning-docs/` | Design docs and drafts from the project's Claude Docs (list below) | Mixed: see each doc's own status line |
| `boss-art/` | Three boss concepts (Crimson Elf, Marble Colossus, Sovereign of Glass): full body, portrait, idle stills, backgrounds, image prompts, idle animation scripts (`idle.cjs`), and the Blender source for Sovereign of Glass | Art reference; bosses are Milestone 4 |
| `art/` | Village night background (with its generator script), the eclipse game icon and emblem, a UI mockup, a UI texture atlas | Reference. The eclipse icon is the app icon since D92; the other files are not in the app's assets |
| `main-menu/` | Ashfall menu mockup, six font options, gameplay and play-screen concepts | Concepts; the chosen menu is in the game (D79) |
| `play-screen/ui-art-brief.md` | Brief for the play screen's UI art | Reference for D81, D82 |
| `dice-window/` | Roll window concepts A, A2 and B, and stills of the 3D die | Concept A and A2 were chosen (D88) |
| `open-threads/` | Concepts for the open story threads journal (book, ledger, letters) | Concepts from the design stage; the feature is built (D91, the Journal D98) |
| `screenshots/` | Screenshots of the play screen and year card during Milestone 2b | Reference |

### Planning docs

| File | What it is |
| --- | --- |
| `implementation-roadmap-original.md` | The first roadmap (2026-12-14). Its text was later merged into PROGRESS.md, which is now the only roadmap |
| `yearly-choices-and-places-starter-draft.md` | First draft of year options and places |
| `year-card-paths-and-first-batch.md` | Paths and the first batch of year options |
| `year-scenes-plan.md`, `year-scenes-content-batch.md` | Year scenes design and its content batch |
| `scenes-as-an-interactive-book.md` | Scene voice, odds and AI cost |
| `scene-package-content-list.md` | Content list for the scene package |
| `background-head-starts-draft.md` | Path head starts and social rank per background |
| `balance-simulation-first-results.md` | First 300-life balance run and the fixes Dave approved |
| `milestone-2.5-npcs-and-relationships-design.md` | NPCs, family, relationships, NPC memory, living world (Milestone 2.5) |
| `foundation-audit-and-fix-plan.md` | The foundation audit behind D54 |
| `music-instrument-palette-proposal.md` | Music instrument palette and main theme (proposal, Milestone 9) |
| `lore-wishlist.md` | Every piece of lore the game will need, in build order, and what to write first |
| `lore-so-far.md` | All the lore that exists, written out in full (2026-12-19) |

## Images were shrunk

To keep the repository small to clone, every PNG over 600 KB was saved as WebP (quality 85, at most 1920 px on the long side). Smaller images are copied unchanged. That took the images from about 200 MB to about 25 MB. The full-size originals stay in the project's shared files under the same paths with a `.png` extension.

## Kept outside the repository

These are too big for git (GitHub refuses files over 100 MB, and anything this size makes every clone slow) or are copies of something already here. They stay in the project's shared files.

| File | Size | What it is | Why not here |
| --- | --- | --- | --- |
| `Harbor and Meadow - Continuous Mix.wav` | 215 MB | Music mix | Over GitHub's 100 MB limit |
| `Empire of Ashes - Extended Pulse.wav` | 31 MB | The menu music's source mix | The game uses `menu-theme.ogg` (in `apps/desktop/src/renderer/src/assets/`, identical to the project file) |
| `*/Pixel Art/Idle/* - Transparent Idle.webp`, `Mountain Idle/Colossus - Mountain Transparent.webp` | 25 to 67 MB each | Animated boss idles with transparent backgrounds | Render outputs; the stills, prompts and `idle.cjs` scripts that make them are here |
| `*/Pixel Art/Idle/*.mp4`, `Mountain Idle/Colossus - Mountain Idle.mp4` | 16 to 19 MB each | The same idles as videos | Render outputs, as above |
| `dice-window/meshy-d20.glb` | 21 MB | Dave's original Meshy d20 | The game ships a 0.3 MB cut of it: `apps/desktop/src/renderer/src/assets/dice/d20.glb` |
| `exports/boss-art-pictures.zip` | 51 MB | Zip of the boss art PNGs | Same pictures as `boss-art/` |
| `audio/menu-theme.ogg` | 2 MB | Menu theme | Already in the game's assets |
| `The Hollow Age — handover v0.2 (export).md` | 40 KB | The original handover | Already here as `docs/handover-v0.2.md` (identical) |
| `design/*.md` | | Death and epitaph, lifespan and ageing | Already here in `docs/design/` (identical) |
| `docs/*.md` | | Older copies of README, CHANGELOG, DECISIONS, PROGRESS (2026-12-16) | The repository's copies are newer |
| `lore/year-options-proposal-batch-03/04/05-*.md` | | Approved year option batches | Already here in `docs/content/`; the repository's copies are newer (they say where each batch was built) |
| `uploads/` | | Images and files Dave attached in chats, saved without names | No names or context; the ones that mattered were saved under the folders above |
