---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: executing
stopped_at: Completed 07-02-PLAN.md
last_updated: "2026-03-14T05:28:41Z"
last_activity: "2026-03-14 -- Plan 07-02 complete: Railway deployment config (Dockerfile + railway.json), production tsc -b build pipeline with project references. 328 tests."
progress:
  total_phases: 7
  completed_phases: 7
  total_plans: 19
  completed_plans: 19
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-13)

**Core value:** An AI agent can create a complete, visually rich presentation through structured MCP tool calls, and a human can immediately view, tweak, reorder, and present it -- locally or from any browser.
**Current focus:** All 19 plans complete across 7 phases. 328 tests passing. Cloud deployment config ready for Railway.

## Current Position

Phase: 7 of 7 (Cloud Deployment & Slidev Verification) -- COMPLETE
Plan: 3 of 3 in current phase -- COMPLETE
Status: All phases complete
Last activity: 2026-03-14 -- Plan 07-02 complete: Railway deployment config, production build pipeline. 328 tests.

Progress: [██████████] 100% (19/19 plans overall, 3/3 in phase)

## Performance Metrics

**Velocity:**
- Total plans completed: 16
- Average duration: 4min
- Total execution time: 75min

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 - Data Layer | 3/3 | 10min | 3min |
| 2 - Generation Pipeline & CLI | 3/3 | 15min | 5min |
| 3 - MCP Server & Live Reload | 2/2 | 10min | 5min |
| 4 - Template System & Component Registry | 3/3 | 16min | 5min |
| 5 - Google Slides Embed | 2/2 | 6min | 3min |
| 6 - Dashboard UI | 3/3 | 12min | 4min |
| 7 - Cloud Deployment & Slidev Verification | 3/3 | 24min | 8min |

**Recent Trend:**
- 01-01: 3min (2 tasks, 10 files)
- 01-02: 3min (2 tasks, 10 files)
- 01-03: 4min (2 tasks, 6 files)
- 02-01: 2min (2 tasks, 3 files)
- 02-02: 11min (2 tasks, 11 files)
- 02-03: 2min (1 task, 3 files)
- 03-01: 5min (2 tasks, 12 files)
- 03-02: 5min (2 tasks, 14 files)
- 04-01: 5min (2 tasks, 7 files)

- 04-02: 5min (2 tasks, 6 files)
- 04-03: 6min (2 tasks, 18 files)
- 05-01: 2min (2 tasks, 5 files)
- 05-02: 4min (2 tasks, 11 files)
- 06-01: 4min (2 tasks, 20 files)
- 06-02: 5min (2 tasks, 12 files)
- 06-03: 3min (2 tasks, 10 files)
- 07-01: 6min (2 tasks, 12 files)
- 07-02: 6min (2 tasks, 13 files)
- 07-03: 12min (2 tasks, 3 files)

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Research]: PGLite replaces SQLite for local mode -- eliminates dual-dialect Drizzle schema problem
- [Research]: UnoCSS (not TailwindCSS) -- Slidev bundles UnoCSS, installing Tailwind causes conflicts
- [Research]: Template parameters use `<<param>>` delimiters -- avoids Vue `{{ }}` collision
- [Research]: MCP stdout must redirect to stderr from line 1 -- prevents JSON-RPC corruption
- [01-01]: Used vitest@3.2 (latest stable v3) since vitest@4.0 not yet available
- [01-01]: Live-types pattern resolves via Vitest custom conditions, not raw node --eval (pnpm strict hoisting)
- [01-02]: pushSchema from drizzle-kit/api works correctly for test DB setup; raw SQL fallback included for resilience
- [01-02]: Column helpers are functions (not constants) to avoid shared Drizzle column references across tables
- [01-03]: All operations use dependency injection (db + storage as args) -- no globals, enables isolated testing
- [01-03]: Slide filenames use UUID prefix (8-char) for stability across reorders -- positions change but files don't
- [01-03]: createPresentation uses insert-then-update to get UUID before building directoryPath
- [02-01]: Manifest src: entries contain ONLY src: path -- no inline frontmatter (avoids Slidev merge priority override)
- [02-01]: Generation functions follow same DI pattern as operations: (db, storage, id) args
- [02-02]: setContext() injection pattern for tests avoids drizzle-kit/api CJS compatibility issues in Vite
- [02-02]: Vite alias resolves @tedify/core to source TypeScript (no build needed for dev/test)
- [02-02]: Slide delete captures presentationId before deletion to enable manifest regeneration
- [02-03]: Serve is a top-level command (tedify serve), not noun-verb -- it's an action, not a CRUD operation
- [02-03]: Dynamic import of @slidev/cli via await import() for lazy loading heavy Slidev dependencies
- [02-03]: PGLite rejects non-UUID strings for uuid columns -- tests must use valid UUID format for nonexistent ID scenarios
- [03-01]: Used registerTool() (not deprecated tool()) for MCP SDK 1.27 best practice
- [03-01]: Context singleton duplicated from CLI intentionally -- MCP runs as separate process
- [03-01]: delete_slide in MCP captures presentationId before deletion for manifest regen (same CLI pattern)
- [03-02]: Route factories accept (db, storage, broadcast) -- same DI pattern as CLI and MCP packages
- [03-02]: Search route /search registered before /:id to prevent 'search' matching as id parameter
- [03-02]: Backoff pure functions (calculateBackoffDelay, shouldReload) exported separately for testability
- [03-02]: RECONNECTING_WS_SCRIPT as string constant for injection into HTML pages
- [Phase 04]: [04-01]: applyTemplate keeps unrecognized <<param>> tokens as-is rather than stripping or erroring
- [Phase 04]: [04-01]: seedTemplates checks row count (not names) for idempotency
- [Phase 04]: [04-01]: Template-to-slide linking via templateId in CreateSlideInput, not post-creation update
- [Phase 04]: [04-02]: Component operations follow same DI pattern as presentations/slides: (db, ...) args, no globals
- [Phase 04]: [04-02]: getComponentDeps is pure data extraction -- does not install packages (CLI layer responsibility)
- [Phase 04]: [04-02]: seedComponents uses listComponents().length > 0 for idempotency check
- [Phase 04]: [04-03]: CLI --param uses dual format: key=value for apply, name:type:desc:required for create/register
- [Phase 04]: [04-03]: component install prints pnpm add command (does not auto-install)
- [Phase 04]: [04-03]: MCP apply_template catches errors and returns errorContent (does not throw)
- [Phase 04]: [04-03]: Component search route registered before /:slug to prevent collision (same pattern as presentations)
- [Phase 05]: [05-01]: parseGoogleSlidesUrl uses new URL() for validation then regex on pathname for ID extraction
- [Phase 05]: [05-01]: createEmbedSlide composes createSlide then updates slideType/embedSource in a second DB call
- [Phase 05]: [05-01]: Markdown content for embed slides uses Slidev iframe layout with frontmatter url field
- [Phase 05]: [05-02]: CLI embed command follows same noun-verb pattern as slide/template/component commands
- [Phase 05]: [05-02]: MCP create_embed_slide description warns about publicly-shared requirement
- [Phase 05]: [05-02]: HTTP embed route returns 400 (not 500) for invalid URLs since URL parse errors are client errors
- [Phase 06]: [06-01]: @vitejs/plugin-vue, vue, @vue/test-utils, happy-dom added to root devDeps for pnpm strict hoisting compatibility with Vitest
- [Phase 06]: [06-01]: environmentMatchGlobs used for happy-dom environment (deprecated but functional in Vitest 3.2)
- [Phase 06]: [06-02]: VueDraggable must be stubbed in tests because SortableJS requires real DOM -- defineComponent stub renders slot content directly
- [Phase 06]: [06-02]: vi.mock factory for vue-codemirror6 uses dynamic import to avoid hoisting issues with top-level variable references
- [Phase 06]: [06-02]: yamlFrontmatter wraps markdown() extension for YAML frontmatter highlighting in Slidev slide content
- [Phase 06]: [06-02]: TemplateParamForm uses slot for raw mode so PresentationView controls the MarkdownEditor instance
- [Phase 06]: [06-03]: serveStatic placed AFTER all /api/* routes and health check to ensure API routes take priority
- [Phase 06]: [06-03]: Dashboard build and dev scripts added to dashboard package.json (missing from plan 01)
- [Phase 07]: [07-01]: Top-level imports for postgres and drizzle-orm/postgres-js in connection.ts -- simplifies code, mocked in tests
- [Phase 07]: [07-01]: Type assertion at factory boundary for cloud Database type -- Drizzle query builder API identical across drivers
- [Phase 07]: [07-01]: CSP includes unsafe-inline/unsafe-eval for scriptSrc -- required by Slidev/Vue dynamic script evaluation
- [Phase 07]: [07-03]: Export command uses child_process.execFile over programmatic API -- ensures clean Slidev server lifecycle
- [Phase 07]: [07-03]: Default PDF filename: sanitized presentation title + '.pdf' -- human-readable, collision-safe
- [Phase 07]: [07-03]: Mocked execFile in tests prevents actual Slidev invocation -- keeps tests fast, no browser dependency
- [Phase 07]: [07-02]: Dockerfile builder (not Nixpacks) -- reliable pnpm monorepo builds with explicit control
- [Phase 07]: [07-02]: tsconfig.build.json per package -- separates production compilation from dev experience (no tests, no customConditions)
- [Phase 07]: [07-02]: Root tsconfig.json with project references -- enables tsc -b for ordered multi-package builds
- [Phase 07]: [07-02]: Server start script changed from tsx to node dist/index.js -- production uses compiled output

### Pending Todos

None.

### Blockers/Concerns

- Phase 4: Inspira UI + UnoCSS compatibility is empirically unvalidated. Must test 2-3 representative components before finalizing the 20-30 starter set.
- ~~Phase 2: Slidev's native `--- src: ./slides/001.md ---` import syntax may eliminate need for file concatenation.~~ RESOLVED in 02-01: Manifest-based src: import approach implemented and tested. Eliminates HMR loops entirely.

### Resolved by Gap Analysis (2026-03-13)

Issues found by 3-agent review (integration checker, spec compliance, goal-backward architecture):

- **RESOLVED: HTTP API layer added to Phase 3** — UI needs HTTP transport to reach @tedify/core, especially in cloud mode. Plan 03-03 added.
- **RESOLVED: Asset URL scheme assigned to Phase 1+2** — Canonical `/@tedify-assets/` scheme designed in StorageAdapter (Phase 1), enforced in generation pipeline (Phase 2). Prevents retroactive path rewriting.
- **RESOLVED: `tedify serve` command added to Phase 2** — Slidev dev server orchestration was unspecified. Plan 02-03 added.
- **RESOLVED: Frontmatter preservation added to Phase 2 success criteria** — Generation pipeline must preserve per-slide frontmatter for Slidev features (transitions, layouts, clicks) to work.
- **RESOLVED: Phase 5 added as Phase 6 dependency** — UI needs embed badge rendering from Phase 5.
- **RESOLVED: Missing requirements added** — PRES-06 (get), PRES-07 (update), PRES-08 (serve), GEN-04 (frontmatter), COMP-05 (install), API-01 (HTTP API), ASSET-01 (asset URLs).
- **RESOLVED: PROJECT.md SQLite references updated to PGLite** — Stale references from pre-research era corrected.
- **RESOLVED: Spec deviations documented in REQUIREMENTS.md** — SQLite→PGLite, 25-35→8-10 MCP tools, save-as-template deferred, cloud timing change, WebSocket latency relaxed.
- **RESOLVED: Modular CLI/MCP registration** — Phase 2 CLI and Phase 3 MCP use registration patterns for Phase 4/5 extensibility.

## Session Continuity

Last session: 2026-03-14T05:28:41Z
Stopped at: Completed 07-02-PLAN.md
Resume file: None

---

*State updated: 2026-03-14*
