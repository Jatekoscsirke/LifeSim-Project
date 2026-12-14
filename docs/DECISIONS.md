# Decision log

Every creative, lore or architectural decision goes here with its date and who made it. Claude proposes; the owner decides.

## Decided (from handover v0.2)

| # | Date | Decision | By |
| --- | --- | --- | --- |
| D1 | 2026-12-14 | BitLife-style life sim, one year per turn, serious dark fantasy tone | Owner |
| D2 | 2026-12-14 | Owner writes lore, key characters, key locations and bosses; everything else AI-generated and saved | Owner |
| D3 | 2026-12-14 | Fixed categories with AI-generated sub-options, plus custom actions | Owner |
| D4 | 2026-12-14 | Free-form skill creation (magic and martial) with usage-based evolution | Owner |
| D5 | 2026-12-14 | AI-generated items in the inventory, granted only by the game | Owner |
| D6 | 2026-12-14 | AI provider and model are settings, never hard-coded | Owner |
| D7 | 2026-12-14 | TypeScript, React, Node, SQLite, shared Zod-style schemas, local-first, text before art | Owner |
| D8 | 2026-12-14 | Platform: standalone Windows desktop application, not a browser-based game. Replaces the handover's "runs locally in the browser". | Owner |
| D9 | 2026-12-14 | Desktop shell: Electron. The Node backend, SQLite saves and React UI from the handover run inside it unchanged; the AI adapter and API keys stay in Electron's main (Node) process, never in the UI. Owner left the choice to Claude. | Claude, approved by owner |

## Defaults (owner can change)

| # | Default |
| --- | --- |
| F1 | Character created from a few backgrounds, starting in childhood |
| F2 | Death ends the life with an epitaph; legacy comes later |

## Open (owner to decide)

| # | Question | Needed by | Decision | Date |
| --- | --- | --- | --- | --- |
| O1 | Final title, world map, regions, key locations | Starting region by M2 | | |
| O2 | Schools of magic and their laws | M3 | | |
| O3 | Boss lore, central mystery, world deadline | M4–M5 | | |
| O4 | Starting age and backgrounds | M2 | | |
| O5 | Whether and how legacy continues after death | Later | | |
| O6 | API budget per life | M2 | | |
| O7 | Repository layout, package manager, libraries | M1 | | |
| O8 | Changelog version numbering | M1 | | |
| O9 | Desktop shell for the Windows app | M1 | Electron (D9) | 2026-12-14 |
| O10 | Installer format and packaging tool | M1 | | |

## Template

```
### D<n> — <short title>
Date: YYYY-MM-DD
Decided by: Owner
Context: why this came up
Options considered: A, B, C
Decision: what was chosen
Consequences: what this changes
```
