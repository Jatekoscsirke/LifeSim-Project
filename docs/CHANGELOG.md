# Changelog

All notable changes to The Hollow Age are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each entry names the milestone it belongs to.

Versioning: `0.<milestone>.<patch>` until a first playable release (for example `0.2.3` is the third patch during Milestone 2). Decision D15.

Section types used in each release:

- **Added** — new features
- **Changed** — changes to existing behaviour
- **Fixed** — bug fixes
- **Removed** — removed features (core mechanics are never removed without the owner's approval; link the decision)
- **Lore** — lore entries added or changed (with lore bible version)
- **Save format** — schema changes and migrations (old saves must keep loading)
- **AI** — prompt, schema, model or cost changes
- **Tests** — new or changed test coverage

---

## [Unreleased]

### Decided

- Key NPCs stay few and hand-written; ordinary NPCs are generated per run from owner-written tables when the player enters a region (decision D16, lands in Milestone 2). Details in D17: traits affect numbers, 10 per region to start, engine-only generation, generated NPCs can rise to key NPCs.

## [0.1.0] — 2026-12-14 — Milestone 1: Setup

### Added

- pnpm monorepo: `packages/shared`, `packages/engine`, `packages/core`, `apps/desktop` (D10).
- Zod schemas for character, NPC, place, item, trait, open thread, event log entry, knowledge fact, save meta and actions.
- The effect and condition language shared by traits now and skills, items and titles later (D11), with a trait point budget.
- Seeded RNG with independent named streams and dice notation (`2d6+1`).
- Deterministic engine: effects, conditions, passive modifiers, and four test actions (rest, train a stat, age up, debug effects) with the 12-month time budget and diminishing returns.
- SQLite save store: migrations, append-only event log, atomic action commits keyed by action id, knowledge layers per holder, AI call log.
- Lore importer with clear errors, lore visibility filter (locked entries and secrets never leave the store), token estimate, `pnpm lore:check`.
- AI adapter: provider and model per job, JSON schema output, validation, unknown-id rejection, retries, plain fallback, per-save cost limit, recorded responses reused on retry and replay (D12). Mock provider (default) and Anthropic provider (not yet called live).
- Electron desktop app with a sandboxed window, a narrow typed IPC bridge, encrypted API key storage (D14), and a Milestone 1 foundation-check screen.
- Windows NSIS installer and portable exe built by GitHub Actions (D14).
- Docs: README filled in for Milestone 1, decision log D10–D16.

### Changed

- Platform changed to a standalone Windows desktop application instead of a browser-based game (decision D8), using Electron as the desktop shell (decision D9).
- The handover moved to `docs/handover-v0.2.md`.

### Lore

- Lore bible version: `0.0.1-placeholder` (5 placeholder entries, not canon).

### Save format

- Schema version: v1 (database migration 1).

### AI

- Prompt version `m1.1`: fixed instructions plus core world summary as the cached prefix.

### Tests

- 62 unit and integration tests (`pnpm test`); end-to-end smoke test of the real app with 9 checks (`pnpm e2e`), also run against the packaged build.

### Playtest

- Owner review: approved 2026-12-14.

---

<!-- Template for a new release. Copy above the previous release.

## [0.X.Y] — YYYY-MM-DD — Milestone N: <name>

### Added
-

### Changed
-

### Fixed
-

### Removed
-

### Lore
- Lore bible version: vX

### Save format
- Schema version: vX → vY. Migration: <name>

### AI
-

### Tests
- Test run: <passed>/<total>, command used

### Playtest
- Owner playtest: <date>, result, link to notes

-->
