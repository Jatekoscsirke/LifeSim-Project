# The Hollow Age

> **Status:** Outline only. Sections marked _TBD_ get filled in as milestones land.
> **Source of truth:** `The Hollow Age — handover v0.2`. Where this README and the handover disagree, the handover wins.

A single-player dark fantasy life simulation, built as a standalone Windows desktop application. Each turn is one year of a character's life. An AI narrator writes the story; a deterministic game engine decides what actually happens and remembers it.

**Golden rule:** the AI writes, the game remembers. Everything the AI invents comes back as structured JSON, is validated, and is saved as a record before it counts.

---

## 1. Current state

- **Current milestone:** 1 — Setup (not started)
- **Progress:** see [`PROGRESS.md`](docs/PROGRESS.md)
- **Recent changes:** see [`CHANGELOG.md`](docs/CHANGELOG.md)
- **Decisions:** see [`DECISIONS.md`](docs/DECISIONS.md)

## 2. What the game is

_TBD — short pitch (2–3 paragraphs) drawn from the handover: BitLife pace, serious tone, custom magic and martial skills, a world that moves on its own._

## 3. Quick start

_TBD (Milestone 1)._

**Players**

- Download and run the Windows installer
- Where saves are stored on disk, and how to back up or delete one

**Developers**

- Requirements (Windows version, Node version, package manager)
- Install dependencies
- Run the desktop app in development (mock AI provider, no API key needed)
- Run tests
- Build the Windows installer

## 4. Configuration

_TBD (Milestone 1)._

- API keys: kept in the app's backend process only, never committed and never exposed to the UI layer (stored by the Electron main process; exact storage method TBD)
- Choosing the AI provider and model per job (mock is the default)
- Cost limit per save
- Image generation on/off (Milestone 9)

## 5. Tech stack

As decided in the handover:

- TypeScript everywhere
- React frontend, Node backend
- SQLite for saves, stored locally on the player's PC
- Shared schemas (for example Zod) used by frontend, backend and AI output validation
- Standalone Windows desktop application (decision D8; replaces the handover's browser-based plan)
- Electron as the desktop shell (decision D9): the Node backend runs in Electron's main process, the React UI in its window
- No third-party game engine: the game rules (year engine, action resolver, seeded dice) are our own deterministic TypeScript engine; Three.js only for optional 3D models later

_TBD — installer format and packaging tool (open question O10), exact libraries, versions and repository layout, once agreed with the owner._

## 6. Architecture

_TBD — diagram and one paragraph per module._

Modules from the handover:

| Module | Responsibility |
| --- | --- |
| Lore store | Owner-written canon, read-only at runtime |
| Save store | Character, NPCs, places, items, skills, open threads, event log; migrations and versioned schemas |
| Year engine | Ages the character, runs the scheduler, rolls dice |
| Action resolver | Validates and resolves actions deterministically with a seeded RNG |
| Context builder | Picks what the AI sees on each call, within the token budget |
| AI adapter | Provider and model per job, JSON schemas, retries, mock provider, cost tracking |
| Validator | Checks every AI response before anything is saved |
| Skill system | Building blocks, skill records, usage log, evolution |
| UI | Chat-style story feed with game controls, character sheet, people, inventory, skill book, life log |

### Action pipeline

1. Understand intent (typed actions only)
2. Validate (rules, requirements, costs, time left)
3. Resolve and save (dice and rules; atomic save)
4. Narrate (AI describes what was saved; plain summary on failure)

## 7. Project layout

_TBD (Milestone 1) — folder tree with one line per folder._

## 8. Lore authoring

_TBD — how the owner writes lore entries (one YAML/Markdown file per entry), required fields, how the importer reports errors, and where files live._

## 9. Testing

_TBD (Milestone 1)._

- Unit tests
- Determinism tests (same seed and actions give the same results)
- Validator and guardrail tests (no unapproved rewards, unknown ids rejected)
- Lore leak tests
- How to run a full mock-AI life end to end

## 10. AI cost and usage

_TBD — how cost is tracked per save, where to see it, and how to set the limit._

## 11. Roadmap

Milestones 1–9 from the handover. Status lives in [`PROGRESS.md`](docs/PROGRESS.md).

## 12. Contributing rules (for Claude and anyone else)

- Read the handover before coding; start each session from the current milestone.
- Ask the owner before inventing major lore or making creative or architectural decisions.
- Small, tested steps. Nothing is done until it has been run.
- Use the mock AI provider by default.
- Never replace the dashboard with a plain chat UI, and never replace custom skills with a fixed skill tree or class list.
- Preserve working systems when adding new ones.
- Update this README, `CHANGELOG.md`, `DECISIONS.md` and `PROGRESS.md` with every change.
- Stop after each milestone for the owner's playtest and approval.

## 13. Building and releasing

_TBD — how the Windows installer is built, signed and versioned._

## 14. Licence and assets

_TBD — licence for the code; licence notes for Meshy models and any art tools (check before selling)._
