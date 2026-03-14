# Roadmap: Tedify

## Overview

Build Tedify, an agentic-first presentation platform on Slidev. The architecture flows from data layer through operations to interfaces: PGLite + Drizzle schema first, then the generation pipeline and CLI to validate operations, then MCP server and live reload to close the agent feedback loop, then templates and components to enable rich slide creation, then Google Slides embed for interoperability, then the dashboard UI for human viewing/tweaking, and finally cloud deployment at tedify.app. Each phase delivers a testable, coherent capability that subsequent phases build on.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Data Layer & Monorepo Foundation** - PGLite + Drizzle schema, storage abstraction, pnpm workspace, core skeleton
- [ ] **Phase 2: Generation Pipeline & CLI** - Per-slide-to-slides.md pipeline, CLI with all CRUD operations and --json output
- [ ] **Phase 3: MCP Server & Live Reload** - Agent-callable MCP tools over stdio, WebSocket live reload on changes
- [x] **Phase 4: Template System & Component Registry** - Parameterized templates, component registry, curated starter libraries (completed 2026-03-14)
- [x] **Phase 5: Google Slides Embed** - Embed-by-reference with URL parsing, iframe rendering, embed badges (completed 2026-03-14)
- [ ] **Phase 6: Dashboard UI** - Presentation dashboard, drag-and-drop reordering, inline editor, template/component browser
- [ ] **Phase 7: Cloud Deployment & Slidev Verification** - Production Postgres, S3 storage, tedify.app deployment, Slidev feature verification

## Phase Details

### Phase 1: Data Layer & Monorepo Foundation
**Goal**: A working data layer where presentations and slides can be created, read, updated, and deleted through code, with files stored via a mode-agnostic storage adapter
**Depends on**: Nothing (first phase)
**Requirements**: PRES-01, PRES-02, PRES-03, PRES-04, PRES-05, PRES-06, PRES-07, SLIDE-01, SLIDE-02, SLIDE-03, SLIDE-04, SLIDE-05, SLIDE-06, DEPL-01, ASSET-01
**Success Criteria** (what must be TRUE):
  1. pnpm monorepo builds with ESM throughout and cross-package imports work correctly
  2. PGLite-backed Drizzle schema creates all tables (presentations, slides, templates, components, assets) with migrations
  3. Presentation CRUD (create, list, get, update, search, archive, delete) and slide CRUD (create, read, update, delete, reorder, duplicate) work via @tedify/core function calls with test coverage
  4. StorageAdapter interface exists with a working LocalFS implementation that reads/writes slide Markdown files
  5. Per-slide file architecture is proven: creating a slide writes an individual .md file, and the DB tracks ordering
  6. Canonical asset URL scheme (`/@tedify-assets/`) is defined in StorageAdapter and used for all asset references
  7. Slidev version pinned at ~52.12.0 in package.json with documented upgrade process
**Plans:** 3/3 plans executed

Plans:
- [x] 01-01-PLAN.md -- pnpm monorepo scaffolding, ESM config, Vitest, @tedify/core skeleton
- [x] 01-02-PLAN.md -- Drizzle schema (5 tables), PGLite connection factory, StorageAdapter + LocalFS
- [x] 01-03-PLAN.md -- Presentation CRUD (7 ops) and Slide CRUD (7 ops) with full test coverage

### Phase 2: Generation Pipeline & CLI
**Goal**: A user can perform all presentation and slide operations via CLI, and per-slide files compose into a valid slides.md for Slidev rendering
**Depends on**: Phase 1
**Requirements**: GEN-01, GEN-02, GEN-03, GEN-04, CLI-01, CLI-02, PRES-08, ASSET-01
**Success Criteria** (what must be TRUE):
  1. Per-slide Markdown files compose into a single slides.md in database-defined order with correct `---` separators
  2. Generation pipeline preserves per-slide frontmatter (layout, transition, class, clicks) -- verified with a test slide using Slidev-specific frontmatter
  3. Generation completes in under 50ms for a 50-slide presentation
  4. Slide changes trigger regeneration without infinite HMR loop (write-lock + content hash or `src` import)
  5. CLI commands follow noun-verb pattern (e.g., `tedify slide create`, `tedify presentation list`) for all slide and presentation operations, using modular command registration for extensibility
  6. All CLI commands support `--json` flag returning structured JSON with consistent envelope format
  7. `tedify serve <id>` starts Slidev dev server pointing at the correct presentation directory
  8. Asset URLs in generated slides.md use the canonical `/@tedify-assets/` scheme from the StorageAdapter
**Plans:** 3 plans

Plans:
- [x] 02-01-PLAN.md -- Manifest-based slides.md generation pipeline (src: import pattern, frontmatter preservation, <50ms perf)
- [x] 02-02-PLAN.md -- @tedify/cli package with presentation and slide commands (Commander.js, --json, auto-regeneration)
- [x] 02-03-PLAN.md -- `tedify serve` command with Slidev programmatic dev server integration

### Phase 3: MCP Server & Live Reload
**Goal**: An AI agent can create and modify slides via MCP tool calls and see changes reflected in the browser within 1 second
**Depends on**: Phase 2
**Requirements**: MCP-01, MCP-04, LIVE-01, LIVE-02, API-01
**Success Criteria** (what must be TRUE):
  1. MCP server starts via stdio and responds to tool discovery (list_tools) with valid JSON-RPC
  2. Agent can create a full presentation with multiple slides using only MCP tool calls
  3. All stdout is redirected to stderr from MCP entry point (no JSON-RPC corruption)
  4. MCP server uses modular tool registration (not hard-coded list) so Phases 4 and 5 can extend it
  5. Slide changes push browser reload via WebSocket within 1 second
  6. Browser reconnects automatically with exponential backoff if WebSocket connection drops
  7. HTTP API server exposes all @tedify/core operations as REST endpoints (used by UI in both local and cloud modes)
**Plans:** 2/2 plans executed

Plans:
- [x] 03-01-PLAN.md -- @tedify/mcp server with 10 core tools (modular registration, stdout redirect, Zod schemas)
- [x] 03-02-PLAN.md -- @tedify/server HTTP API (Hono) + WebSocket live reload with broadcast on mutations

### Phase 4: Template System & Component Registry
**Goal**: Users and agents can discover, apply, and create templates and components to build visually rich slides without manual setup
**Depends on**: Phase 2 (needs slide CRUD for template apply and component usage)
**Requirements**: TMPL-01, TMPL-02, TMPL-03, TMPL-04, TMPL-05, COMP-01, COMP-02, COMP-03, COMP-04, COMP-05, CLI-03, MCP-02, MCP-03
**Success Criteria** (what must be TRUE):
  1. User can create parameterized templates with `<<param>>` delimiters and apply them to create new slides
  2. User can list and browse templates by category, seeing parameter definitions
  3. 10+ built-in templates ship covering common slide types (title, two-column, browser frame, quote, code, etc.)
  4. User can register components with name, category, parameters, dependencies, and example usage
  5. User can search components by keyword and browse by category, viewing parameter definitions and usage examples
  6. 20-30 curated starter components ship across categories (backgrounds, text animations, 3D, data viz, interactive, layout)
  7. CLI covers template and component operations (list, search, apply, register)
  8. Agent can discover and apply templates via MCP tool calls
  9. Agent can search and query components via MCP tool calls
**Plans:** 3/3 plans complete

Plans:
- [ ] 04-01-PLAN.md -- Template CRUD operations (create, list, get, apply) with <<param>> substitution and 12 built-in seed templates
- [ ] 04-02-PLAN.md -- Component registry operations (register, list, search, get) with 25 curated starter components
- [ ] 04-03-PLAN.md -- CLI commands (template + component), MCP tools (5 new), and HTTP API routes for templates and components

### Phase 5: Google Slides Embed
**Goal**: Users can embed Google Slides by URL into Tedify presentations, mixing external and native slides in one deck
**Depends on**: Phase 2 (needs slide create and generation pipeline)
**Requirements**: GSLD-01, GSLD-02, GSLD-03, GSLD-04
**Success Criteria** (what must be TRUE):
  1. User can embed a Google Slides slide by providing a URL, and the system creates an embed slide
  2. Embedded slides render live via iframe showing current Google Slides content
  3. Embedded slides display an embed badge in the overview grid distinguishing them from native slides
  4. System correctly parses Google Slides URLs to extract presentation ID and optional slide ID
**Plans:** 2 plans

Plans:
- [x] 05-01-PLAN.md -- Core embed operations: URL parser (10+ formats), createEmbedSlide with iframe layout, duplicateSlide embedSource fix
- [x] 05-02-PLAN.md -- Interface wiring: CLI embed command, MCP create_embed_slide tool, HTTP POST /api/embeds route

### Phase 6: Dashboard UI
**Goal**: Users can browse, manage, and edit presentations through a visual web interface with drag-and-drop reordering and template/component discovery
**Depends on**: Phase 3 (WebSocket + HTTP API for live updates and data), Phase 4 (templates and components to browse), Phase 5 (embed slides need badge rendering)
**Requirements**: UI-01, UI-02, UI-03, UI-04, UI-05
**Success Criteria** (what must be TRUE):
  1. User can browse presentations in a dashboard with card grid, thumbnails, and search
  2. User can drag-and-drop slides in overview grid to reorder them, with changes persisting to DB and triggering regeneration
  3. User can browse templates and components in a visual browser panel with previews and parameter info
  4. User can edit slide content inline with a Markdown editor
  5. Template-based slides show parameter form fields instead of raw Markdown, with toggle to raw mode
**Plans:** 3 plans

Plans:
- [x] 06-01-PLAN.md -- Scaffold @tedify/dashboard package, API client, WebSocket composable, presentation card grid with search
- [ ] 06-02-PLAN.md -- Slide overview grid with drag-and-drop reordering, inline Markdown editor, template parameter form
- [x] 06-03-PLAN.md -- Template and component browser panel, Hono serveStatic integration for production serving

### Phase 7: Cloud Deployment & Slidev Verification
**Goal**: Tedify runs in the cloud at tedify.app with production Postgres and S3 storage, and all inherited Slidev features are verified working
**Depends on**: Phase 6 (full application must work locally first)
**Requirements**: DEPL-02, DEPL-03, SLVD-01, SLVD-02, SLVD-03
**Success Criteria** (what must be TRUE):
  1. Application runs in cloud with production Postgres via postgres.js and S3-compatible storage (Cloudflare R2)
  2. Single-user cloud instance is deployed and accessible at tedify.app
  3. The same CLI commands, MCP tools, and UI dashboard work against the cloud deployment
  4. Asset URL scheme (`/@tedify-assets/`) resolves correctly to S3/R2 in cloud mode
  5. CSP headers configured for Google Slides embeds (`frame-src https://docs.google.com`)
  6. Presenter mode works with generated slides (speaker notes, slide preview, remote sync)
  7. Presentations can be exported to PDF via Playwright
**Plans:** 3 plans

Plans:
- [x] 07-01-PLAN.md -- S3Adapter + cloud Postgres connection factory, cloud mode context, CSP headers
- [x] 07-02-PLAN.md -- Railway deployment (Dockerfile, railway.json) and tedify.app setup
- [x] 07-03-PLAN.md -- tedify export command + Slidev feature verification (presenter mode, PDF export, transitions, dark mode)

## Progress

**Execution Order:**
Phases 1 through 7 execute sequentially, with Phases 4 and 5 potentially parallelizable after Phase 2.

Dependency graph:
- Phase 1 (foundation) -> Phase 2 (pipeline + CLI) -> Phase 3 (MCP + live reload + HTTP API)
- Phase 2 -> Phase 4 (templates + components)
- Phase 2 -> Phase 5 (Google Slides embed)
- Phase 3 + Phase 4 + Phase 5 -> Phase 6 (UI)
- Phase 6 -> Phase 7 (cloud deployment + verification)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Data Layer & Monorepo Foundation | 3/3 | Complete |  |
| 2. Generation Pipeline & CLI | 3/3 | Complete | 2026-03-14 |
| 3. MCP Server, Live Reload & HTTP API | 2/2 | Complete | 2026-03-14 |
| 4. Template System & Component Registry | 3/3 | Complete   | 2026-03-14 |
| 5. Google Slides Embed | 2/2 | Complete | 2026-03-14 |
| 6. Dashboard UI | 3/3 | Complete | 2026-03-14 |
| 7. Cloud Deployment & Slidev Verification | 3/3 | Complete | 2026-03-14 |

---

*Roadmap created: 2026-03-13*
