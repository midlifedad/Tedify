# Tedify

## What This Is

Tedify is an agentic-first presentation platform built on Slidev. It wraps Slidev's web-native rendering engine with a management layer — database-backed slide ordering, a CLI/MCP interface for AI agents, a template system, a component library with registry, Google Slides embed interop, and a presentation dashboard. It runs locally (PGLite) and in the cloud (Postgres) from day one, deployed at tedify.app.

## Core Value

An AI agent can create a complete, visually rich presentation through structured MCP tool calls, and a human can immediately view, tweak, reorder, and present it — locally or from any browser.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Multi-presentation management (create, list, archive, search)
- [ ] Per-slide file architecture with database-controlled ordering
- [ ] Slides.md generation pipeline (per-slide files → composite Slidev input)
- [ ] CLI with noun-verb pattern and --json output for all commands
- [ ] MCP server exposing all operations as agent-callable tools
- [ ] Slide CRUD operations (create, read, update, delete, reorder, duplicate)
- [ ] Drag-and-drop slide reordering in overview grid
- [ ] Template system with parameterized slide definitions
- [ ] Save-as-template workflow (any slide → reusable template)
- [ ] 10+ built-in slide templates (title, two-column, browser frame, quote, etc.)
- [ ] Component registry system (register, list, search, install)
- [ ] 20-30 curated starter components (backgrounds, text animations, 3D, data viz, interactive)
- [ ] Google Slides embed-by-reference (iframe, live rendering)
- [ ] Presentation dashboard (card grid, thumbnails, search)
- [ ] Template & component browser panel in UI
- [ ] WebSocket live reload on slide changes
- [ ] Dual deployment: local (PGLite + filesystem) and cloud (Postgres + S3)
- [ ] Single-user cloud instance at tedify.app
- [ ] Presenter mode (unchanged from Slidev — remotes, speaker notes)
- [ ] PDF export

### Out of Scope

- Multi-user auth / sign-up flows — single user for MVP, schema is multi-tenant ready
- Collaborative editing — deferred to Phase 3
- Local-to-cloud sync layer — deferred to Phase 2
- Google Slides import/convert — MVP is embed-by-reference only
- Workflow automation system — deferred to Phase 2
- Community component marketplace — registry is private in MVP
- Mobile app — web-only
- Template inheritance — deferred to Phase 2

## Context

**Origin:** Built from real experience creating "The Wrong Rubric" presentation for FinMa Family Reunion (Whistler, March 2026) using raw Slidev. Pain points included: single-file slide management consuming massive tokens, no template reuse, rebuilding components from scratch, no drag-and-drop reordering, no structured agent interface.

**Slidev relationship:** Pinned rendering dependency, not a fork. Slidev v52.x releases every 2-3 weeks (minor bumps). Tedify extends via plugin/component system. Upgraded deliberately after integration testing.

**Authoring model:** Content is created by AI agents (Claude Code, Cursor, etc.) working with users outside Tedify. Agents push slides via MCP tools. Tedify UI is for viewing, tweaking, reordering, and presenting — not composing from scratch.

**Component sources:** Inspira UI (128+ Vue 3 components), custom components from The Wrong Rubric (LoopVideo, CrtTv, TextReveal, GraphFrame, DemoWindow, IPhoneFrame), Three.js wrappers, Highcharts with Slidev click integration, QR code polls.

**Existing docs:** Vision document and MVP specification in repo root (`Tedify_Vision_Document.md`, `Tedify_MVP_Specification.md`).

## Constraints

- **Tech stack:** TypeScript, Vue 3, Vite, Slidev (pinned), Drizzle ORM, pnpm workspace
- **Database:** Drizzle ORM with single Postgres schema — PGLite (local) and Postgres (cloud) — no raw SQL
- **Rendering:** Slidev is the rendering engine — do not fork, extend via plugins/components
- **Asset paths:** Relative references in Markdown — must work on both local filesystem and S3
- **Cloud target:** tedify.app — single-user, no auth flows in MVP
- **Schema:** All tables include user_id column for future multi-tenancy

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Slidev as pinned dependency, not fork | Upgrades on our schedule; extend via plugins; avoid maintenance burden | — Pending |
| Drizzle ORM with PGLite for local mode | Single Postgres schema via PGLite (local) and postgres.js (cloud); eliminates dual-dialect problem | — Pending |
| Per-slide files + DB ordering | Solves token waste problem; reordering = DB update not file manipulation | — Pending |
| Component registry built in MVP | Without it, every new component requires code changes; tool isn't useful for real presentations | — Pending |
| Google Slides embed-by-reference | Zero-friction adoption; import/convert too complex for MVP | — Pending |
| Cloud deployment in MVP (not phased) | Need tedify.app working from day one; architecture supports both modes | — Pending |
| Single-user cloud MVP | Get product right first; schema supports multi-tenant; no auth complexity | — Pending |
| Agent creates, Tedify presents | Plays to each system's strengths; Tedify is the viewing/presenting layer | — Pending |

---
*Last updated: 2026-03-13 after gap analysis review*
