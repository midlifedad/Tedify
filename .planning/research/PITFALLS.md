# Domain Pitfalls

**Domain:** Agentic-first presentation platform (Slidev wrapper with MCP, CLI, component registry, dual-deployment)
**Researched:** 2026-03-13

---

## Critical Pitfalls

Mistakes that cause rewrites or major issues.

### Pitfall 1: Drizzle ORM Schema Divergence -- You Cannot Share a Single Schema File Across SQLite and Postgres

**What goes wrong:** Drizzle ORM requires dialect-specific table constructors: `pgTable()` for Postgres and `sqliteTable()` for SQLite. There is no common `table()` function. A developer writes the schema once using `pgTable`, then discovers it cannot be used for SQLite at all -- or writes it for SQLite, then discovers Postgres needs a completely different file with different column type functions. Boolean columns use `pg.boolean()` in Postgres but `sqlite.integer({ mode: 'boolean' })` in SQLite. Timestamps use `pg.timestamp()` vs `sqlite.integer({ mode: 'timestamp' })`. UUIDs are native in Postgres but text in SQLite. This is not an abstraction leak -- it is a fundamental design choice in Drizzle.

**Why it happens:** Drizzle's philosophy is "SQL-like, not ORM-like" -- it embraces dialect differences rather than hiding them. The PROJECT.md and spec both say "Drizzle ORM abstracting SQLite and Postgres -- no raw SQL" which implies a single schema, but Drizzle does not support that. Teams assume "ORM = write once, run anywhere" and discover too late that Drizzle is "type-safe SQL" not "database-agnostic ORM."

**Consequences:** If discovered mid-build, every table definition, every query import, and every migration file needs duplication or restructuring. The entire data access layer architecture must be rethought. This can easily cost 1-2 weeks of rework.

**Prevention:**
1. Define a shared column specification as plain TypeScript objects (column name, logical type, constraints) -- a "schema blueprint."
2. Write two thin schema files (`schema.sqlite.ts` and `schema.pg.ts`) that both derive from the blueprint, using the correct dialect constructors.
3. Create a factory function: `getDb(dialect)` that returns the correct Drizzle instance with the correct schema.
4. All application code imports from a `db/index.ts` that exports dialect-agnostic types and query functions. The actual Drizzle `db` object is instantiated once at startup based on config.
5. Alternative: Use PGlite (Postgres compiled to WASM) for local mode instead of SQLite. This eliminates the dual-dialect problem entirely -- same `pgTable` schema everywhere. Trade-off: PGlite is newer and heavier than SQLite.

**Detection:** If you see `import { sqliteTable } from 'drizzle-orm/sqlite-core'` in a file that also needs to work with Postgres -- stop. If the schema directory has only one set of table definitions for two databases -- stop.

**Phase relevance:** Must be addressed in the very first phase (Foundation). Getting this wrong poisons everything downstream.

**Confidence:** HIGH -- verified via [Drizzle ORM schema docs](https://orm.drizzle.team/docs/sql-schema-declaration), [GitHub Discussion #3396](https://github.com/drizzle-team/drizzle-orm/discussions/3396), and [Drizzle column type docs](https://orm.drizzle.team/docs/column-types/sqlite).

---

### Pitfall 2: Slides.md Generation Loop -- Tedify Writes slides.md, Vite's HMR Watches It, Which Triggers Tedify Again

**What goes wrong:** Tedify's architecture generates a composite `slides.md` from per-slide Markdown files whenever a slide changes. Slidev (via Vite) watches `slides.md` for HMR. When Tedify regenerates `slides.md`, Vite detects the change and triggers a full page reload in the browser. So far so good. But if the Vite reload triggers any side effect that touches slide state (e.g., a WebSocket acknowledgment, a UI callback that writes metadata, a dashboard refresh that updates timestamps), that could trigger another regeneration -- creating an infinite loop or rapid-fire thrashing.

**Why it happens:** There are two independent file watchers in play: (1) Tedify's chokidar watcher on per-slide files, and (2) Vite's built-in watcher on `slides.md` and the `components/` directory. They are unaware of each other. Writing `slides.md` is a side effect that crosses the boundary between Tedify's domain and Slidev's domain. Chokidar itself has a known race condition during directory setup where files created between scan and watch registration are missed.

**Consequences:** Browser enters an infinite reload loop. CPU spikes. Developer experience becomes unusable. In cloud mode, this could cause runaway compute costs.

**Prevention:**
1. Use a write-lock flag: set `isGenerating = true` before writing `slides.md`, and have any watcher callback ignore changes while this flag is set.
2. Debounce all file watcher callbacks with a 100-200ms window using a trailing-edge debounce. Batch rapid changes into a single regeneration.
3. Compare the hash of the new `slides.md` content against the previous write -- skip the write entirely if content has not changed.
4. Consider using Slidev's built-in `src` frontmatter import feature instead of full file concatenation. Slidev already supports `--- src: ./slides/001-title.md ---` syntax, which may eliminate the need to regenerate `slides.md` at all (only the import order changes).
5. If using the pre-parser approach: Slidev has a `./setup/preparser.ts` hook with `transformRawLines()` and `transformSlide()` methods that run before rendering. This could read the database ordering and inject slides dynamically without a separate generation step.

**Detection:** Browser reloading every few hundred milliseconds. CPU at 100%. Network tab showing rapid WebSocket reconnections.

**Phase relevance:** Foundation phase (slides.md generation pipeline). Must be designed correctly before any slide operations are built.

**Confidence:** HIGH -- based on [Vite HMR docs](https://vite.dev/guide/troubleshooting), [Slidev directory structure](https://sli.dev/custom/directory-structure), [chokidar race condition issue #1112](https://github.com/paulmillr/chokidar/issues/1112), and [Slidev importing slides](https://sli.dev/features/importing-slides).

---

### Pitfall 3: Template Parameter Syntax Collides with Vue's Mustache Interpolation

**What goes wrong:** The MVP spec defines templates using `{{parameter_name}}` syntax for parameter substitution. Vue 3 uses the exact same `{{ }}` double curly brace syntax for template interpolation. Since Slidev renders Markdown as Vue components, any `{{parameter}}` in slide content will be interpreted by Vue as a reactive binding -- not as a Tedify template placeholder. Vue will either throw "property parameter is not defined" errors or silently render empty strings.

**Why it happens:** `{{ }}` is the de facto standard for template languages (Mustache, Handlebars, Jinja2, Vue). Choosing it for Tedify template parameters seems natural but collides with the rendering engine. This is documented as a known issue in VuePress (same stack).

**Consequences:** Template substitution must happen before Vue processes the Markdown. If this ordering is not enforced, every template-based slide breaks with cryptic Vue compilation errors. Debugging is painful because the error points to a Vue component, not the template system.

**Prevention:**
1. Use a distinctive delimiter that does not collide with Vue: `<<parameter>>`, `[[parameter]]`, or `%{parameter}%`. This is the simplest fix.
2. If `{{ }}` syntax is kept: template substitution MUST happen at generation time (when `slides.md` is written), not at render time. The generated Markdown must contain literal values, never unresolved placeholders.
3. Never pass unsubstituted template content to Slidev. The generation pipeline must be: read template -> substitute parameters -> write final Markdown -> Slidev renders. No deferred substitution.
4. Add a validation step that scans generated slide Markdown for any remaining `{{ }}` patterns that are not intentional Vue bindings, and fails loudly.

**Detection:** Vue runtime errors about undefined properties. Slides rendering blank where template values should appear. The word "parameter_name" appearing literally in rendered slides.

**Phase relevance:** Template system phase. Must be decided before writing the first template.

**Confidence:** HIGH -- verified via [Vue template syntax docs](https://vuejs.org/guide/essentials/template-syntax.html), [VuePress issue #108](https://github.com/vuejs/vuepress/issues/108), and the Tedify MVP spec Section 6.1.

---

### Pitfall 4: MCP Server stdout Corruption -- console.log Destroys the JSON-RPC Protocol

**What goes wrong:** The MCP server uses stdio transport (JSON-RPC over stdin/stdout). Any `console.log()` call in the server code, in any dependency, or in any error handler writes to stdout -- corrupting the protocol stream. The MCP client receives malformed JSON, silently drops messages, or crashes. The server appears to "randomly" stop responding to tool calls.

**Why it happens:** stdio transport is invisible -- developers cannot see the protocol messages. `console.log` is the default debugging tool in Node.js. Third-party libraries (Drizzle logging, Vite output, chokidar debug messages) also write to stdout by default. A single stray log statement anywhere in the dependency tree can corrupt the protocol. This was identified as one of the top MCP implementation mistakes in 2025.

**Consequences:** Agent integration becomes unreliable. Tool calls fail intermittently. Debugging is extremely difficult because the corruption is invisible in normal logging. This was severe enough that 43% of early MCP servers in 2025 audits had related issues.

**Prevention:**
1. Redirect ALL logging to stderr from the very first line of the MCP server entry point: override `console.log = console.error`.
2. Use a structured logging library (pino, winston) configured to write to stderr or a file -- never stdout.
3. Set Drizzle's logger to write to stderr: `{ logger: { logQuery: (q) => process.stderr.write(q + '\n') } }`.
4. Add a CI test that starts the MCP server, sends a `list_tools` request, and verifies the response is valid JSON-RPC. This catches stdout pollution from any dependency.
5. Never use `process.stdout.write()` directly in the MCP server package.
6. Consider running the MCP server in a separate process from the Vite dev server to prevent Vite's console output from leaking.

**Detection:** MCP client logs showing JSON parse errors. Agent tool calls timing out. Intermittent "connection reset" errors from the MCP client.

**Phase relevance:** MCP server phase. Must be enforced from the very first MCP server file.

**Confidence:** HIGH -- verified via [MCP TypeScript SDK docs](https://github.com/modelcontextprotocol/typescript-sdk), [Nearform MCP pitfalls article](https://nearform.com/digital-community/implementing-model-context-protocol-mcp-tips-tricks-and-pitfalls/), and [MCP specification](https://modelcontextprotocol.io/specification/2025-11-25).

---

## Moderate Pitfalls

### Pitfall 5: Inspira UI Components Require TailwindCSS but Slidev Uses UnoCSS

**What goes wrong:** The MVP spec lists Inspira UI as a primary component source (128+ Vue 3 components). Inspira UI is built with TailwindCSS v4. Slidev has used UnoCSS as its default CSS framework since v0.42.0. While UnoCSS supports most Tailwind utility classes, it is not 100% compatible -- especially with TailwindCSS v4 features like OkLCH color space, new container queries, and v4-specific config syntax. Components that work in a standard Tailwind project may render incorrectly or not at all in Slidev's UnoCSS environment.

**Why it happens:** UnoCSS is "Tailwind-compatible" in the sense that most utility class names work, but it is a different engine with different internals. Inspira UI components may use Tailwind's `@apply` directive, Tailwind-specific plugins (`tailwindcss-animate`), or PostCSS features that UnoCSS does not support.

**Prevention:**
1. Test each Inspira UI component in the actual Slidev environment before adding it to the curated starter set. Do not assume compatibility.
2. Option A: Configure Slidev to use TailwindCSS instead of UnoCSS. This is possible but means giving up Slidev's default UnoCSS presets and theme integration.
3. Option B: Keep UnoCSS and adapt each component's CSS manually. For each Inspira UI component, extract the Tailwind classes and verify they work in UnoCSS, replacing any that do not.
4. Option C: Only include Inspira UI components that use basic utility classes (no plugins, no v4-specific features). Focus the curated set on components that are confirmed compatible.
5. Document the CSS framework decision in STACK.md as a first-phase decision. Do not defer it.

**Detection:** Components rendering without styles. Missing animations. Layout breakage that only appears in Slidev but works in a standalone Vue project.

**Phase relevance:** Component registry phase. Must be validated before curating the starter set.

**Confidence:** MEDIUM -- confirmed Slidev uses UnoCSS via [Slidev UnoCSS docs](https://sli.dev/custom/config-unocss). Inspira UI uses TailwindCSS v4 per [Inspira UI intro](https://dev.to/rahul_vashishtha/introducing-inspira-ui-a-fresh-open-source-ui-library-for-vue-12k). Exact compatibility gaps need empirical testing.

---

### Pitfall 6: Asset Path Resolution Breaks Across Local and Cloud Modes

**What goes wrong:** Slide Markdown references assets with relative paths like `![diagram](/assets/images/arch.png)`. Locally, this resolves against the filesystem. In cloud mode, assets live in S3. The leading `/` in the path implies an absolute path from the web root, but the actual resolution depends on whether Slidev's dev server is serving files (local) or a CDN/S3 bucket is serving them (cloud). If the asset abstraction layer does not intercept and rewrite these paths at generation time, images break in one mode or the other.

**Why it happens:** Markdown image syntax `![alt](path)` has no concept of storage backends. Developers write paths that work locally and assume they will work in production. The spec says "relative paths in Markdown, resolved by the storage adapter" -- but the adapter must operate at generation time (when `slides.md` is written), not at render time (when Slidev processes the Markdown). Slidev has no built-in concept of a storage adapter.

**Prevention:**
1. Define a canonical asset URL scheme: all asset references in Markdown use a Tedify-specific prefix like `/@tedify-assets/` that gets rewritten by the generation pipeline to the correct URL for the current mode.
2. In local mode: `/@tedify-assets/images/arch.png` -> `/public/assets/images/arch.png` (served by Vite's static file server).
3. In cloud mode: `/@tedify-assets/images/arch.png` -> `https://assets.tedify.app/<presentation-id>/images/arch.png` (S3 CDN URL).
4. The rewriting happens in the slides.md generation pipeline, before Slidev sees the content.
5. Never allow raw filesystem paths (`/Users/amir/presentations/...`) in Markdown -- validate and reject them.
6. Write integration tests that verify the same presentation renders correctly in both modes with identical visual output.

**Detection:** Broken images in cloud mode that work locally. 404 errors for assets. Images loading from wrong paths after deployment.

**Phase relevance:** Foundation phase (data access abstraction layer). Must be designed before any asset-handling code is written.

**Confidence:** MEDIUM -- based on architecture analysis of the spec. The dual-mode asset problem is a standard challenge in local/cloud hybrid systems. The specific Slidev integration needs empirical validation.

---

### Pitfall 7: SQLite Concurrent Access from CLI, MCP Server, and UI Simultaneously

**What goes wrong:** In local mode, the CLI process, MCP server process, and Vite dev server (UI) all access the same SQLite database file. SQLite handles concurrency through file locking. If WAL mode is not enabled, a write from the CLI blocks reads from the UI. Even with WAL mode, concurrent long-running writes can cause `SQLITE_BUSY` errors. The `better-sqlite3` driver is synchronous and blocks the Node.js event loop during queries -- a long write blocks the entire process.

**Why it happens:** SQLite is designed for single-process use. Multiple Node.js processes accessing the same database file is a known challenge. The `better-sqlite3` library specifically warns: "You might not want to use better-sqlite3 if you have many concurrent writes." In Tedify's architecture, the MCP server, CLI, and a potential WebSocket server could all write simultaneously (e.g., agent creating slides while user reorders in UI).

**Prevention:**
1. Enable WAL mode immediately on connection: `PRAGMA journal_mode=WAL`.
2. Set a busy timeout: `PRAGMA busy_timeout=5000` (wait up to 5 seconds for locks).
3. Route all database writes through a single process. The MCP server and CLI should communicate with a lightweight local API server (or use IPC) rather than each opening their own database connection.
4. If multi-process access is unavoidable, use Turso (libSQL) for local mode instead of raw SQLite -- it handles concurrent access better and is Drizzle-compatible.
5. Keep write transactions short. Never hold a transaction open while waiting for file I/O or network calls.
6. Monitor WAL file size in development. If it grows unbounded, checkpoint starvation is occurring.

**Detection:** `SQLITE_BUSY` errors in CLI or MCP logs. UI freezing momentarily during slide operations. WAL file growing to megabytes.

**Phase relevance:** Foundation phase (database layer). Architecture decision about process topology.

**Confidence:** HIGH -- verified via [better-sqlite3 performance docs](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/performance.md) and [WAL mode documentation](https://wchargin.com/better-sqlite3/performance.html).

---

### Pitfall 8: MCP Tool Explosion -- Too Many Tools Confuses the LLM

**What goes wrong:** The spec defines 25+ MCP tools across slides, presentations, templates, and components. LLMs have a finite context window, and every tool definition (name, description, parameter schema) consumes tokens. With 25+ tools, the model must parse a large tool catalog on every request, increasing latency and reducing accuracy. Models may invoke the wrong tool (e.g., `update_slide` instead of `update_presentation`) or hallucinate parameters.

**Why it happens:** It feels natural to expose every CLI command as an MCP tool. But MCP tools are not CLI commands -- they are consumed by an LLM that must choose among them. More tools = more confusion. Research and 2025 MCP audits found that overlapping tool names or excessive counts lead to wrong tool selection.

**Prevention:**
1. Start with the minimum viable tool set: 8-10 tools maximum for MVP. An agent needs `create_presentation`, `create_slide`, `update_slide`, `delete_slide`, `reorder_slides`, `list_templates`, `apply_template`, `list_components`, `search_components`.
2. Combine related operations: instead of separate `create_slide` and `create_embed_slide`, use a single `create_slide` with an optional `embed_source` parameter.
3. Use clear, unambiguous tool names. Avoid `get_slide` vs `get_presentation` -- use `get_slide_content` and `get_presentation_overview`.
4. Test with the actual agent: have Claude create a full presentation and observe which tools it selects correctly vs. incorrectly.
5. Add composite "workflow" tools later (e.g., `create_presentation_from_outline`) that bundle multiple operations.

**Detection:** Agent selecting wrong tools. Agent passing presentation parameters to slide tools. Increased latency on tool selection.

**Phase relevance:** MCP server phase. Tool catalog should be designed before implementation.

**Confidence:** MEDIUM -- based on [Nearform MCP pitfalls](https://nearform.com/digital-community/implementing-model-context-protocol-mcp-tips-tricks-and-pitfalls/) and general LLM tool-use research. Exact threshold depends on the model.

---

### Pitfall 9: pnpm Workspace TypeScript Path Resolution and Module System Mismatch

**What goes wrong:** Tedify uses a pnpm monorepo with multiple packages (CLI, MCP server, UI). Shared TypeScript types defined in a `@tedify/core` or `@tedify/db` package cannot be imported by consuming packages unless TypeScript path mappings, `exports` fields in `package.json`, and build configuration are all precisely aligned. ESM/CJS mismatches between packages cause "Cannot find module" or "ERR_REQUIRE_ESM" errors. Injected workspace dependencies (hardlinks) do not update when source files change, breaking the dev workflow.

**Why it happens:** pnpm's strict node_modules structure exposes dependency resolution issues that npm/yarn would silently paper over. TypeScript's project references, path aliases, and module resolution modes (Node16, Bundler, NodeNext) interact in complex ways. A shared package built as ESM cannot be consumed by a CJS package without explicit interop configuration.

**Prevention:**
1. Use `"type": "module"` consistently across all packages in the workspace. Do not mix ESM and CJS.
2. Configure `tsconfig.json` with `"moduleResolution": "bundler"` for all packages (matches Vite's resolution).
3. Use `workspace:*` protocol in `package.json` dependencies for all internal packages.
4. The shared `@tedify/db` package should export types and runtime code from a single entry point with proper `exports` field in `package.json`.
5. Run shared packages in watch mode during development so changes propagate immediately.
6. Add a workspace-level `turbo.json` or `nx.json` for build orchestration if build order matters (e.g., `@tedify/db` must build before `@tedify/cli`).

**Detection:** "Cannot find module @tedify/db" errors. Type checking passes but runtime imports fail. Changes to shared packages not reflected in consuming packages until manual rebuild.

**Phase relevance:** Foundation phase (project initialization). Must be configured correctly at `pnpm init` time.

**Confidence:** HIGH -- verified via [pnpm workspace docs](https://pnpm.io/workspaces) and [monorepo TypeScript guide](https://jsdev.space/complete-monorepo-guide/).

---

## Minor Pitfalls

### Pitfall 10: Slidev Version Pinning Creates a False Sense of Stability

**What goes wrong:** The spec says "pin Slidev version, upgrade deliberately." This is correct, but the pinned version may have bugs or missing features that are fixed in later releases. Over time, the gap between pinned and latest grows, making eventual upgrades harder. Slidev releases every 2-3 weeks -- after 3 months, you are 6+ releases behind.

**Prevention:**
1. Pin to a specific minor version (e.g., `~0.52.0`), not an exact patch.
2. Schedule a Slidev upgrade check every 4 weeks: read the changelog, run integration tests against the new version.
3. Keep integration tests that verify Tedify's specific Slidev interactions: slides.md parsing, component rendering, HMR behavior, export functionality.
4. Never let the gap exceed 2 minor versions without a conscious decision.

**Detection:** Features in Slidev docs that do not work in the pinned version. Increasing difficulty of upgrades.

**Phase relevance:** Ongoing maintenance, but the integration test suite should be built in the Foundation phase.

**Confidence:** HIGH -- based on [Slidev releases](https://github.com/slidevjs/slidev/releases).

---

### Pitfall 11: WebSocket Reconnection Storm After Server Restart

**What goes wrong:** Tedify adds a custom WebSocket server for live reload notifications. When the Vite dev server restarts (common during development), all WebSocket clients attempt to reconnect simultaneously. If the reconnection logic uses a fixed retry interval (e.g., every 1 second), all clients reconnect at the same instant, creating a "thundering herd" that can overwhelm the server.

**Prevention:**
1. Use exponential backoff with jitter for WebSocket reconnection on the client side.
2. Send keepalive pings every 5 seconds to detect stale connections before the browser's default timeout (which can be 30+ seconds).
3. Consider using Vite's built-in HMR WebSocket instead of a custom one. Slidev already uses Vite's HMR for hot reload -- Tedify's generation pipeline only needs to trigger a Vite HMR update (by writing `slides.md`), not maintain its own WebSocket.

**Detection:** Server logs showing many simultaneous connection attempts. Browser console showing rapid WebSocket reconnect/disconnect cycles.

**Phase relevance:** Live reload implementation phase. May be avoidable entirely by leveraging Vite's HMR.

**Confidence:** MEDIUM -- standard WebSocket pitfall, not Tedify-specific.

---

### Pitfall 12: Component Registry Dependency Conflicts with Slidev's Vite Setup

**What goes wrong:** Components in the registry may depend on npm packages that conflict with Slidev's or Vite's dependency tree. For example, a component requiring `three@0.160` while Slidev's theme pins `three@0.155`. Or a component using a Vite plugin that conflicts with Slidev's existing Vite configuration.

**Prevention:**
1. When registering a component, validate its dependencies against the current `node_modules` tree. Warn if a version conflict exists.
2. Use pnpm's strict dependency resolution -- it will surface conflicts immediately rather than silently resolving to a wrong version.
3. For the curated starter set: test every component in the actual Slidev environment, not in isolation. "Works in a standalone Vue app" does not mean "works in Slidev."
4. Consider lazy-loading heavy dependencies (Three.js, GSAP) only when a component that needs them is used in a presentation, rather than installing everything upfront.

**Detection:** Vite build errors mentioning duplicate modules. Runtime errors about incompatible API versions. Components rendering differently than expected.

**Phase relevance:** Component registry phase.

**Confidence:** MEDIUM -- identified in [Tedify MVP spec risk #8](Tedify_MVP_Specification.md).

---

### Pitfall 13: Google Slides Embed iframes and Content Security Policy

**What goes wrong:** Google Slides embed URLs (`docs.google.com/presentation/d/.../embed`) work in standard HTML pages, but Content Security Policy (CSP) headers on tedify.app may block iframe loading. In local mode, there is no CSP issue. In cloud mode, if the hosting platform (Railway, Vercel, etc.) adds default CSP headers, Google Slides embeds silently fail -- showing a blank iframe with no error in the slide view.

**Prevention:**
1. Configure CSP headers on tedify.app to explicitly allow `frame-src https://docs.google.com`.
2. Test embed slides in both local and cloud mode before considering the feature complete.
3. Add a fallback: if the iframe fails to load (detect via `onload`/`onerror` events), show a clickable link to the Google Slides URL instead of a blank frame.

**Detection:** Blank iframes in cloud mode. Browser console showing CSP violation errors. Embeds working locally but not on tedify.app.

**Phase relevance:** Google Slides embed phase and cloud deployment phase.

**Confidence:** MEDIUM -- standard web security issue. Google's embed URLs are designed for iframe use, but CSP policies vary by hosting platform.

---

### Pitfall 14: Slidev's Pre-Parser is an Advanced Feature That Can Break Editor Integration

**What goes wrong:** If Tedify uses Slidev's `./setup/preparser.ts` hook (instead of or in addition to slides.md generation), custom syntax introduced via the pre-parser will not be understood by editor tools (VS Code Slidev extension, Prettier plugin). This means developers editing slide files in VS Code lose syntax highlighting, autocompletion, and formatting for any custom markup.

**Why it happens:** Slidev's own documentation warns: pre-parsers "can break editor integrations through implicit syntax changes." The pre-parser is a build-time transform invisible to editors.

**Prevention:**
1. Prefer the slides.md generation approach (concatenating standard Markdown files) over custom pre-parser syntax.
2. If using the pre-parser, keep transformations minimal -- reorder slides and inject metadata, but do not invent new Markdown syntax.
3. Document any pre-parser transformations so developers know what is happening to their Markdown before Slidev sees it.

**Detection:** VS Code showing syntax errors in valid slide files. Prettier reformatting breaking slide content. Editor losing features after preparser customization.

**Phase relevance:** Foundation phase (slides.md generation pipeline design).

**Confidence:** HIGH -- directly from [Slidev pre-parser docs](https://sli.dev/custom/config-parser).

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|---|---|---|
| Foundation / DB Schema | **#1 Drizzle dual-dialect schema** -- most impactful pitfall in the entire project | Design the schema abstraction layer first. Consider PGlite as an alternative to SQLite. Decide before writing a single table definition. |
| Foundation / Generation Pipeline | **#2 Slides.md regeneration loop** -- Tedify writes, Vite watches, potential infinite cycle | Use content hashing + write-lock flag. Evaluate Slidev's native `src` imports as an alternative to full concatenation. |
| Foundation / Monorepo Setup | **#9 pnpm workspace module resolution** -- breaks silently, costs days to debug | Use ESM everywhere. Configure `moduleResolution: bundler`. Test cross-package imports before writing any business logic. |
| Template System | **#3 Mustache syntax collision with Vue** -- every template breaks | Choose non-conflicting delimiters on day one. Never allow unsubstituted placeholders to reach Slidev. |
| MCP Server | **#4 stdout corruption** -- makes the entire agent integration unreliable | Override console.log to stderr. Add CI test for protocol integrity. |
| MCP Server | **#8 Tool explosion** -- degrades agent accuracy | Start with 8-10 tools. Add more only after testing with real agent workflows. |
| Component Registry | **#5 TailwindCSS vs UnoCSS** -- curated components may not render correctly | Test every component in Slidev before including in starter set. Make CSS framework decision early. |
| Component Registry | **#12 Dependency conflicts** -- npm version collisions with Slidev | Validate dependency compatibility on registration. Test in Slidev context, not isolation. |
| Cloud Deployment | **#6 Asset path resolution** -- images break in cloud mode | Define canonical asset URL scheme. Rewrite at generation time. |
| Cloud Deployment | **#13 CSP blocking Google Slides embeds** -- silent failure | Configure frame-src CSP header. Add iframe load failure detection. |
| Database Layer | **#7 SQLite concurrent access** -- SQLITE_BUSY errors | Enable WAL mode. Consider single-writer architecture or Turso. |
| Live Reload | **#2 and #11** -- regeneration loop and reconnection storm | Content hashing. Exponential backoff. Evaluate leveraging Vite's built-in HMR. |
| Ongoing | **#10 Slidev version pinning drift** -- upgrades get harder over time | Scheduled upgrade checks. Integration test suite. |

---

## Sources

### Official Documentation
- [Drizzle ORM Schema Declaration](https://orm.drizzle.team/docs/sql-schema-declaration)
- [Drizzle ORM SQLite Column Types](https://orm.drizzle.team/docs/column-types/sqlite)
- [Drizzle ORM Postgres Column Types](https://orm.drizzle.team/docs/column-types/pg)
- [Slidev Directory Structure](https://sli.dev/custom/directory-structure)
- [Slidev Importing Slides](https://sli.dev/features/importing-slides)
- [Slidev Pre-Parser Configuration](https://sli.dev/custom/config-parser)
- [Slidev UnoCSS Configuration](https://sli.dev/custom/config-unocss)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [MCP Specification 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25)
- [Vue Template Syntax](https://vuejs.org/guide/essentials/template-syntax.html)
- [pnpm Workspaces](https://pnpm.io/workspaces)
- [better-sqlite3 Performance](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/performance.md)

### Community and Analysis
- [Drizzle ORM Discussion #3396: Same Schema Different Databases](https://github.com/drizzle-team/drizzle-orm/discussions/3396)
- [Nearform: MCP Tips, Tricks and Pitfalls](https://nearform.com/digital-community/implementing-model-context-protocol-mcp-tips-tricks-and-pitfalls/)
- [MCP 2026 Roadmap](http://blog.modelcontextprotocol.io/posts/2026-mcp-roadmap/)
- [MCP Security Risks and Controls](https://www.redhat.com/en/blog/model-context-protocol-mcp-understanding-security-risks-and-controls)
- [Chokidar Race Condition Issue #1112](https://github.com/paulmillr/chokidar/issues/1112)
- [Slidev TailwindCSS Issue #2143](https://github.com/slidevjs/slidev/issues/2143)
- [VuePress Curly Braces Issue #108](https://github.com/vuejs/vuepress/issues/108)
- [Complete Monorepo Guide: pnpm + Workspace](https://jsdev.space/complete-monorepo-guide/)
- [Inspira UI Introduction](https://dev.to/rahul_vashishtha/introducing-inspira-ui-a-fresh-open-source-ui-library-for-vue-12k)
