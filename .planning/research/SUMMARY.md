# Project Research Summary

**Project:** Tedify — Agentic-First Presentation Platform on Slidev
**Domain:** Presentation management platform with MCP/CLI agent interface
**Researched:** 2026-03-13
**Confidence:** HIGH

## Executive Summary

Tedify is a managed presentation layer on top of Slidev that treats MCP and CLI as the primary interfaces, not the GUI. The core architectural bet is a per-slide file architecture: each slide is its own Markdown file, ordered by the database, and `slides.md` is a generated build artifact assembled before Slidev reads it. This solves Slidev's single-file token waste problem for AI agents while preserving everything Slidev offers — web-native rendering, Vue 3 interactivity, presenter mode, PDF export, and live HMR. The product occupies a unique intersection that no competitor reaches: web-native rendering power combined with an agent-first architecture, a queryable component registry, and local/cloud portability. The closest competitor (Alai) has an MCP server but lacks the component registry, the Slidev rendering engine, and local mode.

The recommended stack is a pnpm monorepo with `@tedify/core` as the single operations layer called by thin CLI (Commander.js) and MCP (@modelcontextprotocol/sdk v1.27.x, stdio transport) wrappers. **The most critical architecture decision discovered during research: Drizzle ORM does NOT support a shared schema across SQLite and Postgres.** `sqliteTable` and `pgTable` are fundamentally different APIs — booleans, timestamps, and UUIDs are defined differently in each dialect, and there is no shared `table()` constructor. The solution is to use PGLite (embedded Postgres in WASM, 2.6 MB gzipped) for local mode instead of SQLite. This eliminates the dual-dialect problem entirely: one Postgres schema, one set of migrations from drizzle-kit, identical query behavior across local and cloud. The local-to-cloud migration becomes purely a connection string swap (PGLite file-backed vs production Postgres) plus a storage adapter swap (LocalFS vs S3). This decision must be made before writing the first table definition — if discovered mid-build, every table, every query, and every migration file must be restructured.

Key risks cluster in the Foundation phase. The slides.md generation pipeline must use a write-lock flag and content hashing to prevent an infinite Vite HMR feedback loop (Tedify writes slides.md, Vite detects the change and reloads, a UI callback triggers another write). The MCP server must redirect all stdout to stderr from line one to avoid corrupting the JSON-RPC protocol stream. The pnpm monorepo must be configured ESM-throughout with `moduleResolution: bundler` before any business logic is written. Template parameter syntax must use non-`{{ }}` delimiters (e.g., `<<param>>`) to avoid collision with Vue's mustache interpolation. Getting these four decisions right in Foundation prevents multi-week rewrites downstream.

## Key Findings

### Recommended Stack

The stack is a TypeScript-first pnpm monorepo targeting Node.js 22 LTS. Slidev is pinned at ~52.12.0 with tilde to accept patches but control minor bumps — Slidev releases every 2-3 weeks and must be upgraded deliberately with integration tests. TypeScript is pinned to 5.9.x; TS 6.0 RC was announced in March 2026 but is a transition release before Go-based TS 7.0 and should not be adopted yet.

**Core technologies:**
- **PGLite** (`@electric-sql/pglite`): embedded Postgres in WASM for local mode — eliminates dual-dialect schema problem; Drizzle first-class support via `drizzle-orm/pglite`
- **Drizzle ORM 0.45.x + drizzle-kit 0.30.x**: single Postgres schema (`pgTable`) drives both local (PGLite) and cloud (postgres.js); v1.0.0-beta exists but is pre-release — stay on 0.45.x
- **@modelcontextprotocol/sdk 1.27.x**: stdio transport for local agent integration; MCP SDK v2 is pre-alpha, use v1.x; HTTP transport added in v1.10.0 for cloud mode (defer to Phase 2)
- **Commander.js 14.x**: noun-verb CLI with `--json` output envelope; v15 goes ESM-only in May 2026 — stay on 14.x
- **Slidev ~52.12.0 + UnoCSS (bundled)**: do NOT install TailwindCSS separately — it conflicts with Slidev's bundled UnoCSS; use `@unocss/preset-wind3` which covers the vast majority of Tailwind utilities
- **vue-draggable-plus 0.6.x**: SortableJS wrapper with Vue 3 Composition API; superior to deprecated `vuedraggable` (Vue 2 era)
- **chokidar 4.x + ws 8.x**: file watching (v4 reduced deps from 13 to 1) + WebSocket for live reload; do NOT use Socket.IO — overkill for one-way reload notifications
- **Cloudflare R2 via @aws-sdk/client-s3 3.x**: zero egress fees, 10 GB free tier, S3-compatible — effectively free for single-user MVP
- **Vitest 4.x**: native Vite integration, zero-config for this stack; do not use Jest
- **tsup 8.x**: bundles CLI and MCP server to distributable JS; do not use raw `tsc`
- **postgres.js 3.x**: production Postgres driver (pure JS, no native addon); preferred over `pg` (node-postgres)

See `.planning/research/STACK.md` for the complete version table, pinning rationale, installation commands, and the full "What NOT to Install" list.

### Expected Features

Tedify's competitive position is the intersection of web-native rendering power (from Slidev), agent-first architecture (MCP+CLI as primary interface), a discoverable component registry, and local/cloud portability. No competitor reaches all four simultaneously.

**Must have (table stakes — MVP Phase 1):**
- Multi-presentation management dashboard — every competitor has this; without it Tedify is raw Slidev with extra steps
- Per-slide file architecture + DB-ordered slides.md generation — the core innovation; everything depends on it
- Slide CRUD (create, update, delete, reorder, duplicate) + Presentation CRUD via CLI, MCP, and UI
- CLI with `--json` output — agents need structured I/O; fragile string parsing otherwise
- MCP server — the product's reason to exist; Alai already has one
- WebSocket live reload — agent creates slide, human sees result in under one second
- Drag-and-drop slide reordering — most visible UX gap between Tedify and raw Slidev
- Dual deployment (local PGLite + cloud Postgres) — bake in from day one; retrofit is painful
- Inherited from Slidev at zero cost: presenter mode, PDF export, transitions, code highlighting, dark mode

**Should have (competitive differentiators — MVP Phase 1 or 2):**
- Template system with parameterized definitions — agents discover and apply templates with typed parameters; no competitor has a structured parameter API
- Component registry with agent-discoverable metadata — queryable registry with slug, category, parameter definitions, example usage; no competitor has this for AI agents
- Curated starter component library (20-30 components) — Inspira UI (128+ Vue 3 components) + custom components from The Wrong Rubric project
- Google Slides embed-by-reference — zero-friction adoption; mix embedded Google Slides with native Tedify slides in one presentation; no competitor does this
- Template and component browser panel — visual discovery for humans; MCP tools for agents; same library, two audiences
- Template-aware inline editor — parameter form fields instead of raw Markdown for template-based slides
- Save-as-template workflow — any slide becomes a reusable template

**Defer to Phase 2:**
- Save-as-template workflow (can manually create templates in MVP)
- Template inheritance ("browser frame" base with variants)
- Workflow automation (saved multi-step agent scripts)
- Local-to-cloud sync (bidirectional with conflict resolution)
- Expanded component library beyond the 20-30 starter set

**Defer to Phase 3+:**
- Multi-user auth and sign-up flows (schema has user_id for future multi-tenancy)
- Collaborative real-time editing (OT/CRDT)
- Google Slides import/convert (embed-by-reference gives 80% of value for 5% of effort)
- Community component marketplace

**Anti-features — explicitly do not build:**
- WYSIWYG drag-and-drop editor — Canva spent years on this; Tedify's model is agent-creates/human-tweaks via form fields and MCP
- AI content generation built into Tedify — the external agent (Claude, Cursor) has the AI brain; Tedify is the rendering/management layer
- PPTX export with editable text — Slidev renders as images; a new export pipeline is not worth the effort; PDF is sufficient

See `.planning/research/FEATURES.md` for the full competitive matrix and feature dependency chain.

### Architecture Approach

Tedify is a five-layer system organized as a pnpm monorepo. Data flows downward: agent/CLI/UI send operations to `@tedify/core`, which writes to the database and storage. Events flow upward: `@tedify/core` emits change events through a central EventEmitter to the WebSocket server, which notifies the browser, which Slidev's Vite HMR then hot-reloads. The sync layer (local-to-cloud bidirectional sync) is deferred to Phase 2. The UI is the lowest-priority layer — it is visualization on top of the agent API, not the primary authoring surface.

**Major components:**
1. **@tedify/db** — Drizzle schema (Postgres dialect only, used for both PGLite and production Postgres), PGLite and postgres.js connection factory, drizzle-kit migrations; this is the single schema source of truth
2. **@tedify/storage** — `StorageAdapter` interface with LocalFS and S3 implementations; swapped based on `TEDIFY_MODE` environment variable; asset URL rewriting happens here
3. **@tedify/core** — all business logic: presentation-ops, slide-ops, template-ops, component-ops, slides.md generation pipeline, central EventEmitter; CLI and MCP are thin wrappers around this
4. **@tedify/cli** — Commander.js wrapper; parses args, calls @tedify/core, formats output with `--json` flag; contains zero business logic
5. **@tedify/mcp** — MCP tool wrapper; validates inputs, calls @tedify/core, returns JSON; contains zero business logic; all stdout redirected to stderr
6. **@tedify/ws** — WebSocket server subscribing to @tedify/core EventEmitter; pushes reload notifications to connected browsers
7. **@tedify/slidev-addon** — custom Slidev layouts and globally registered Vue components; extends Slidev via convention directories, never modifies Slidev internals
8. **@tedify/ui** — Vue 3 SPA for dashboard, slide overview grid with drag-and-drop, inline editor, template/component browser panels

**Key patterns to enforce:**
- Operations layer as single source of truth (CLI and MCP are input parsers + output formatters only)
- StorageAdapter interface (all file I/O is mode-agnostic; swap local/cloud without touching business logic)
- Event-driven change propagation (EventEmitter decouples operations from notification; enables future sync layer)
- `slides.md` as build artifact (never edited directly; regenerated on every slide mutation with write-lock + content hash)
- Presentation-per-directory isolation (each presentation is a self-contained directory; Slidev serves each independently)

See `.planning/research/ARCHITECTURE.md` for full data flow diagrams, the PGLite decision rationale, and the complete anti-pattern list with explanations.

### Critical Pitfalls

1. **Drizzle dual-dialect schema — CRITICAL (Foundation phase)** — `sqliteTable` and `pgTable` are incompatible APIs in Drizzle ORM; maintaining two parallel schema files is a bug factory that diverges over time. Solution: use PGLite for local mode so the entire project uses one Postgres schema dialect from day one. Must be decided before writing the first table definition. If discovered mid-build: 1-2 weeks of rework.

2. **slides.md regeneration loop — CRITICAL (Foundation phase)** — Tedify writes `slides.md`, Vite's HMR detects the change and triggers a browser reload, a UI callback could trigger another write creating an infinite CPU-spiking loop. Solution: write-lock flag (`isGenerating = true`), trailing-edge debounce (100-200ms), content hashing to skip writes when content is identical. Alternative: evaluate Slidev's native `--- src: ./slides/001.md ---` import syntax which may eliminate full concatenation entirely.

3. **MCP stdout corruption — CRITICAL (MCP phase)** — any `console.log()` call anywhere in the MCP server process (including third-party libraries) writes to stdout, corrupting the JSON-RPC protocol stream. The agent receives malformed JSON and tool calls fail intermittently. Solution: from the first line of the MCP entry point, override `console.log = console.error`. Configure Drizzle's logger to write to stderr. Add a CI test that sends a `list_tools` request and verifies a valid JSON-RPC response — this catches stdout pollution from any dependency.

4. **Template `{{ }}` collision with Vue — CRITICAL (Template phase)** — `{{parameter}}` is interpreted by Vue's template engine as a reactive binding before Tedify substitutes values, causing runtime errors or silent blank renders. Solution: use `<<param>>` or `[[param]]` delimiters, or ensure substitution happens at generation time before Slidev processes the Markdown. Decide before writing the first template definition.

5. **pnpm workspace ESM/CJS mismatch — HIGH (Foundation phase)** — mixed module systems across packages cause "Cannot find module" and ERR_REQUIRE_ESM errors that are painful to debug. Solution: `"type": "module"` in all package.json files, `"moduleResolution": "bundler"` in all tsconfig files, `workspace:*` protocol for internal dependencies, test cross-package imports before writing any business logic.

Additional moderate pitfalls to monitor:
- Inspira UI components use TailwindCSS v4 but Slidev bundles UnoCSS — test each component in the actual Slidev environment before including in the starter set
- Asset path resolution breaks across local/cloud modes — define canonical `/@tedify-assets/` URL scheme rewritten at generation time
- MCP tool catalog explosion — start with 8-10 tools, not 25+; LLMs confuse overlapping tool names
- Component registry dependency conflicts with Slidev's Vite setup — validate each component's dependencies against the existing node_modules tree

See `.planning/research/PITFALLS.md` for the full 14-pitfall list with detection signals and phase-specific warnings.

## Implications for Roadmap

The build order is driven by dependency chains — higher layers cannot exist without lower layers. The architecture researcher and features researcher independently converged on the same 7-phase ordering. Phase groupings reflect architectural boundaries, not arbitrary weekly goals.

### Phase 1: Foundation (DB + Storage + Core Skeleton)
**Rationale:** Everything depends on the data layer and storage abstraction. Getting the PGLite + Drizzle setup right here prevents multi-week rewrites in every subsequent phase. The pnpm workspace ESM configuration must also be correct before any business logic is written.
**Delivers:** `@tedify/db` with Postgres schema (PGLite-backed locally), `@tedify/storage` with LocalFS adapter and StorageAdapter interface defined, `@tedify/core` config + EventEmitter + presentation/slide operation skeletons, monorepo tooling (tsup, Vitest, ESLint, Prettier), per-slide file architecture proven in tests.
**Addresses:** Dual deployment foundation (PGLite local, Postgres cloud), per-slide file schema design
**Avoids:** Pitfall #1 (dual-dialect schema — use PGLite), Pitfall #9 (pnpm ESM mismatch)
**Research flag:** SKIP — schema and tooling choices are fully documented with working code examples in STACK.md and ARCHITECTURE.md. PGLite + Drizzle setup is verified via official docs.

### Phase 2: Generation Pipeline + CLI
**Rationale:** The slides.md generation pipeline is the critical path between Tedify's per-slide architecture and Slidev's single-file expectation. The CLI is the fastest way to test the pipeline manually and iteratively. Must validate the write-lock + debounce + content-hash approach before connecting to Slidev, and must also investigate the `src` import alternative.
**Delivers:** slides.md generation pipeline with regeneration loop prevention, `@tedify/cli` with presentation and slide commands + `--json` output, `@tedify/slidev-addon` minimal (custom layouts), integration tests verifying pipeline correctness and performance (<50ms for 50 slides).
**Addresses:** Per-slide file architecture (full implementation), CLI with --json output, slide CRUD, presentation CRUD
**Avoids:** Pitfall #2 (regeneration loop), Pitfall #14 (preparser breaking editor integration)
**Research flag:** SKIP — pattern is fully specified in ARCHITECTURE.md with data flow diagrams and prevention strategies.

### Phase 3: MCP Server + Live Reload
**Rationale:** Both MCP and WebSocket wrap the same operations validated through the CLI in Phase 2. The CLI validates the operations layer first; MCP wraps it for agents second. Live reload closes the agent-action-to-visual-result loop — the full agentic authoring cycle is not testable without it.
**Delivers:** `@tedify/mcp` with 8-10 initial tools (not 25+), all stdout redirected to stderr, CI test for protocol integrity, `@tedify/ws` WebSocket server with exponential backoff reconnection, chokidar file watcher integration.
**Addresses:** MCP server (the product's reason to exist), WebSocket live reload
**Avoids:** Pitfall #4 (stdout corruption), Pitfall #8 (tool explosion)
**Research flag:** SKIP for MCP server structure (well-documented SDK patterns and ARCHITECTURE.md examples). CONSIDER a brief planning session to validate the tool catalog design — the optimal 8-10 initial tools are best determined by having an agent attempt to create a full presentation and observing tool selection accuracy.

### Phase 4: Template System + Component Registry
**Rationale:** Both build on working slide/presentation CRUD from Phases 1-2. Templates require slide creation to apply them; the component registry requires slides to use components in. Inspira UI compatibility with UnoCSS is the biggest empirical unknown in the entire project — must be validated before committing to the 20-30 component starter set.
**Delivers:** Template CRUD + apply + parameter substitution (with `<<param>>` delimiters, not `{{ }}`), 10+ built-in templates, component registry schema and operations, 20-30 curated components (each tested in the actual Slidev/UnoCSS environment), CLI and MCP template/component tools.
**Addresses:** Template system, component registry, curated starter library, template-aware inline editor
**Avoids:** Pitfall #3 (Mustache/Vue collision), Pitfall #5 (TailwindCSS vs UnoCSS), Pitfall #12 (dependency conflicts)
**Research flag:** NEEDS RESEARCH — Inspira UI + UnoCSS compatibility is empirically unknown. Before finalizing which 20-30 components to include, build 2-3 representative Inspira UI components in the actual Slidev environment and verify they render correctly. The curated set list cannot be finalized from research alone.

### Phase 5: Google Slides Embed
**Rationale:** Independent of templates and components; depends only on the slide operations layer established in Phase 2. Moderate, self-contained complexity. Delivers the zero-friction adoption story — users keep their existing Google Slides decks and mix them with native Tedify slides.
**Delivers:** Embed slide type in `@tedify/core`, Google Slides URL parsing (presentation ID + slide ID extraction), iframe markdown generation, offline placeholder fallback, embed badge in overview grid, CLI and MCP embed commands/tools.
**Addresses:** Google Slides embed-by-reference
**Avoids:** Pitfall #13 (CSP blocking iframes — configure `frame-src https://docs.google.com` in cloud deployment)
**Research flag:** SKIP — well-defined scope, no complex unknowns, standard iframe embedding patterns.

### Phase 6: UI Layer
**Rationale:** The GUI is the lowest priority for an agent-first platform. CLI and MCP are the primary interfaces. The UI is a visualization and tweaking layer, not the authoring surface. It can be built once the operations layer API shape is stable after Phases 1-4.
**Delivers:** `@tedify/ui` dashboard (presentation card grid + thumbnails + search), slide overview grid with vue-draggable-plus drag-and-drop reordering, inline Markdown editor with template-aware parameter form fields, template + component browser panel, WebSocket live reload integration, Google Slides embed badge.
**Addresses:** Presentation dashboard, drag-and-drop reordering, template/component browser, template-aware inline editor
**Avoids:** Anti-feature trap of building a WYSIWYG editor; the UI is a viewer/tweaker, not a creator
**Research flag:** SKIP — Vue 3 SPA patterns are well-established, vue-draggable-plus is documented, WebSocket reconnection patterns are standard.

### Phase 7: Cloud Deployment
**Rationale:** PGLite means local mode uses the same Postgres dialect as production. The cloud migration is swapping the connection string (PGLite file-backed → production postgres.js) and the storage adapter (LocalFS → S3). No schema rewriting. Railway is the target deployment platform — Swarmify already operates there, and a Drizzle + Node.js + Postgres template is available.
**Delivers:** `@tedify/storage` S3 adapter (Cloudflare R2), production Postgres connection factory via postgres.js, canonical asset URL scheme (`/@tedify-assets/`) with generation-time path rewriting, deployment pipeline to tedify.app on Railway, CSP headers configured for Google Slides embeds.
**Addresses:** Cloud mode, tedify.app production deployment, Cloudflare R2 asset storage
**Avoids:** Pitfall #6 (asset path resolution — `/@tedify-assets/` scheme), Pitfall #13 (CSP — configure `frame-src`)
**Research flag:** SKIP — Railway + Postgres + Drizzle is a standard deployment path with a documented template.

### Phase Ordering Rationale

- **Data layer before everything** — Drizzle schema + PGLite must exist before any CRUD operation can be written. The dialect decision at this layer propagates through every subsequent phase.
- **Generation pipeline and CLI before MCP** — CLI is the fastest feedback loop for manually testing the operations layer. MCP wraps validated operations, not unvalidated ones.
- **Core CRUD before templates and components** — templates apply to slides, components are used in slides; working slide creation is a prerequisite.
- **Google Slides embed is independent** — it depends only on slide create (Phase 2), making it a self-contained addition that can be slotted after templates or in parallel.
- **UI last** — the agent-first architecture inverts the typical priority. GUI is visualization on top of the agent API.
- **Cloud last** — PGLite makes local mode use the same dialect, so cloud deployment is a configuration swap, not a rewrite. This is the payoff for the PGLite decision in Phase 1.

### Research Flags

**Needs deeper research during planning:**
- **Phase 4 (Template + Component Registry):** Inspira UI + UnoCSS compatibility is empirically unvalidated. Build 2-3 representative components in the actual Slidev environment before finalizing the starter set list. This is the highest-uncertainty item in the entire project.
- **Phase 3 (MCP tool catalog):** The optimal 8-10 initial tools and their parameter schemas benefit from agent testing validation. Run a quick test where Claude attempts to create a full presentation before locking in the tool catalog design.

**Standard patterns — skip research-phase:**
- **Phase 1 (Foundation):** PGLite + Drizzle setup is documented with code examples; pnpm ESM workspace config is standard.
- **Phase 2 (Generation Pipeline + CLI):** slides.md generation algorithm is fully specified in ARCHITECTURE.md; Commander.js patterns are standard.
- **Phase 5 (Google Slides Embed):** Scoped feature with no complex unknowns.
- **Phase 6 (UI Layer):** Vue 3 SPA + vue-draggable-plus patterns are established and well-documented.
- **Phase 7 (Cloud Deployment):** Railway + Postgres + Drizzle + S3 is a standard deployment stack with working templates.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All core versions verified against official releases as of 2026-03-13. PGLite recommendation deviates from the original SQLite plan but is backed by Drizzle's own documentation (Discussion #3396) confirming the fundamental incompatibility. |
| Features | HIGH (table stakes) / MEDIUM (differentiators) | Table stakes are validated by 7-competitor analysis. Differentiators (component registry, template system) have no direct precedent — confidence is in the design rationale, not empirical validation against comparable systems. |
| Architecture | HIGH | PGLite decision verified via Drizzle GitHub Discussion #3396 and PGLite official docs. Five-layer monorepo architecture is a standard pattern applied to this specific domain. The slides.md generation pipeline is well-specified. |
| Pitfalls | HIGH (critical) / MEDIUM (moderate) | Critical pitfalls (#1 Drizzle dialect, #2 regeneration loop, #4 stdout corruption, #3 template syntax) are all verified with official documentation and known community issues. Moderate pitfalls (#5 TailwindCSS/UnoCSS, #6 asset paths) are well-reasoned but require empirical validation. |

**Overall confidence: HIGH**

### Gaps to Address

- **Inspira UI + UnoCSS compatibility (Phase 4):** The exact set of UnoCSS-compatible Inspira UI components is unknown without hands-on testing in Slidev. Handle during Phase 4 planning by building 2-3 representative components first. Fallback: adapt CSS manually for each component or restrict the starter set to components using only basic utility classes.
- **slides.md `src` import alternative (Phase 2):** Slidev's native `--- src: ./slides/001.md ---` import syntax may eliminate the need for full file concatenation, preventing the regeneration loop at the source rather than working around it. This was identified as a possible alternative but not fully evaluated. Should be prototyped in Phase 2 before committing to the write-lock approach.
- **MCP tool catalog design (Phase 3):** The recommendation is 8-10 initial tools. Which 8-10 is a design decision that benefits from agent testing. A brief session where Claude attempts to create a presentation will reveal which tools are missing and which names cause confusion.
- **PGLite performance validation (Phase 1):** PGLite is newer and less battle-tested than SQLite. Its behavior under Tedify's specific query patterns (ordered slide queries, frequent inserts during active authoring sessions, simultaneous CLI + MCP + UI access in local mode) should be validated early in Phase 1 with targeted load tests before the full data layer is built on top of it.

## Sources

### Primary (HIGH confidence)
- [Drizzle ORM Documentation](https://orm.drizzle.team/docs/) — schema declaration, SQLite/Postgres column types, PGLite connection setup
- [Drizzle ORM Discussion #3396](https://github.com/drizzle-team/drizzle-orm/discussions/3396) — community confirmation of no cross-dialect shared schema
- [PGLite Documentation](https://pglite.dev/docs/orm-support) — ORM support, Node.js file-system persistence, performance characteristics
- [Slidev GitHub Releases](https://github.com/slidevjs/slidev/releases) — v52.12.0 version confirmation
- [Slidev Directory Structure](https://sli.dev/custom/directory-structure) — component, layout, setup hook conventions
- [Slidev Importing Slides](https://sli.dev/features/importing-slides) — `src` import alternative to full concatenation
- [Slidev Pre-Parser Docs](https://sli.dev/custom/config-parser) — editor integration breakage warning
- [Slidev UnoCSS Config](https://sli.dev/custom/config-unocss) — confirms UnoCSS as default, wind3 preset (Tailwind-compatible)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) — v1.27.1, stdio transport, server architecture
- [MCP Specification 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25) — JSON-RPC protocol details
- [Vue Template Syntax](https://vuejs.org/guide/essentials/template-syntax.html) — `{{ }}` interpolation behavior
- [pnpm Workspaces](https://pnpm.io/workspaces) — workspace protocol, strict node_modules
- [better-sqlite3 Performance](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/performance.md) — concurrent write warnings
- [Vitest v4 Blog](https://vitest.dev/blog/vitest-4) — v4.1.0 current release confirmation
- [Node.js Releases](https://nodejs.org/en/about/previous-releases) — v22 LTS status, EOL dates
- [Cloudflare R2 Pricing](https://developers.cloudflare.com/r2/pricing/) — free tier details (10 GB, zero egress)

### Secondary (MEDIUM confidence)
- [Nearform: MCP Tips, Tricks and Pitfalls](https://nearform.com/digital-community/implementing-model-context-protocol-mcp-tips-tricks-and-pitfalls/) — stdout corruption issue, tool count research
- [Alai MCP Server Blog](https://getalai.com/blog/mcp-server-for-presentations) / [GitHub](https://github.com/getalai/alai-mcp-server) — primary competitor MCP analysis
- [Gamma AI Review 2026](https://max-productive.ai/ai-tools/gamma/) / [Deep Dive](https://www.sketchbubble.com/blog/gamma-explained-a-comprehensive-deep-dive-into-the-ai-powered-presentation-platform/) — competitor feature analysis
- [Inspira UI Introduction](https://dev.to/rahul_vashishtha/introducing-inspira-ui-a-fresh-open-source-ui-library-for-vue-12k) — TailwindCSS v4 dependency confirmed
- [Chokidar Race Condition Issue #1112](https://github.com/paulmillr/chokidar/issues/1112) — watcher timing edge case
- [VuePress Issue #108](https://github.com/vuejs/vuepress/issues/108) — historical precedent for `{{ }}` / Vue collision
- [Railway Postgres + Drizzle Template](https://railway.com/deploy/xata-postgresql-nodejs-drizzle) — cloud deployment patterns
- [Complete Monorepo Guide: pnpm + Workspace](https://jsdev.space/complete-monorepo-guide/) — ESM configuration guidance
- [Beautiful.ai: How It Works](https://www.beautiful.ai/presentation-software) — competitor analysis
- [Zapier: Best AI Presentation Makers 2026](https://zapier.com/blog/best-ai-presentation-maker/) — competitive landscape overview

### Tertiary (LOW confidence)
- [2026 Guide to AI Presentation Makers - Nerd Level Tech](https://nerdleveltech.com/the-2026-guide-to-ai-presentation-makers-gamma-tome-beautifulai-canva) — competitive landscape, needs cross-validation
- [PPTAgent MCP](https://mcpcow.com/en/service/pptagent/) — alternative MCP presentation tool, single source

---
*Research completed: 2026-03-13*
*Ready for roadmap: yes*
