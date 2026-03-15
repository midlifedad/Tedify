# Requirements: Tedify

**Defined:** 2026-03-13
**Core Value:** An AI agent can create a complete, visually rich presentation through structured MCP tool calls, and a human can immediately view, tweak, reorder, and present it — locally or from any browser.

## v1 Requirements

Requirements for MVP release. Each maps to roadmap phases.

### Presentation Management

- [x] **PRES-01**: User can create a new presentation with title and optional description
- [x] **PRES-02**: User can list all presentations showing title, date, and slide count
- [x] **PRES-03**: User can archive a presentation to remove it from the active list
- [x] **PRES-04**: User can search presentations by title
- [x] **PRES-05**: User can delete a presentation and all its slides
- [x] **PRES-06**: User can view a single presentation's details (title, description, theme, slide count, dates)
- [x] **PRES-07**: User can update a presentation's title, description, or theme
- [x] **PRES-08**: User can start a dev server for a presentation via `tedify serve <id>` to view it in a browser

### Slide Operations

- [x] **SLIDE-01**: User can create a new slide with Markdown content in a presentation
- [x] **SLIDE-02**: User can view a slide's Markdown content and metadata
- [x] **SLIDE-03**: User can update a slide's Markdown content
- [x] **SLIDE-04**: User can delete a slide from a presentation
- [x] **SLIDE-05**: User can reorder slides within a presentation by changing position
- [x] **SLIDE-06**: User can duplicate an existing slide within the same presentation

### Generation Pipeline

- [x] **GEN-01**: Per-slide Markdown files are composed into a single slides.md in database-defined order for Slidev rendering
- [x] **GEN-02**: Slide changes trigger slides.md regeneration without infinite HMR loop (write-lock + content hash)
- [x] **GEN-03**: Generation completes in under 50ms for a 50-slide presentation
- [x] **GEN-04**: Generation pipeline preserves per-slide frontmatter (layout, transition, class, clicks) for Slidev rendering

### CLI Interface

- [x] **CLI-01**: User can perform all slide and presentation operations via CLI commands using noun-verb pattern (e.g., `tedify slide create`, `tedify presentation list`)
- [x] **CLI-02**: All CLI commands support `--json` flag returning structured JSON with consistent envelope format
- [x] **CLI-03**: CLI covers template and component operations (list, search, apply, register)

### MCP Server

- [x] **MCP-01**: Agent can perform all slide and presentation operations via MCP tool calls over stdio transport
- [x] **MCP-02**: Agent can discover and apply templates via MCP tool calls
- [x] **MCP-03**: Agent can search and query components via MCP tool calls
- [x] **MCP-04**: MCP server starts with 8-10 core tools; all stdout redirected to stderr to prevent JSON-RPC corruption

### Template System

- [x] **TMPL-01**: User can create parameterized slide templates with typed parameter definitions
- [x] **TMPL-02**: User can list and browse available templates by category
- [x] **TMPL-03**: User can apply a template with parameter values to create a new slide
- [x] **TMPL-04**: Template parameters use `<<param>>` delimiters (not `{{ }}`) to avoid Vue collision
- [x] **TMPL-05**: 10+ built-in templates ship with MVP (title, two-column, browser frame, quote, code, image, comparison, etc.)

### Component Registry

- [x] **COMP-01**: User can register a component with name, slug, category, parameters, dependencies, and example usage Markdown
- [x] **COMP-02**: User can search components by keyword and browse by category
- [x] **COMP-03**: User can view component details including parameter definitions and example usage
- [x] **COMP-04**: 20-30 curated starter components ship with MVP across categories (backgrounds, text animations, 3D, data viz, interactive, layout)
- [x] **COMP-05**: User can install a component's dependencies into the presentation project

### Google Slides Embed

- [x] **GSLD-01**: User can embed a Google Slides slide by URL into a Tedify presentation
- [x] **GSLD-02**: Embedded slides render live via iframe showing current Google Slides content
- [x] **GSLD-03**: Embedded slides display an embed badge in the overview grid
- [x] **GSLD-04**: System parses Google Slides URLs to extract presentation ID and optional slide ID

### User Interface

- [x] **UI-01**: User can browse presentations in a dashboard with card grid, thumbnails, and search
- [x] **UI-02**: User can drag-and-drop to reorder slides in overview grid (updates DB positions, triggers regeneration)
- [x] **UI-03**: User can browse templates and components in a visual browser panel with previews
- [x] **UI-04**: User can edit slide content inline with a Markdown editor
- [x] **UI-05**: Template-based slides show parameter form fields instead of raw Markdown (with toggle to raw mode)

### HTTP API

- [x] **API-01**: UI communicates with @tedify/core via HTTP API endpoints for all CRUD operations (works identically in local and cloud modes)

### Asset Management

- [x] **ASSET-01**: Asset URLs use a canonical scheme (`/@tedify-assets/`) that resolves correctly in both local filesystem and cloud S3 modes

### Live Reload

- [x] **LIVE-01**: Slide changes push browser reload via WebSocket within 1 second
- [x] **LIVE-02**: Browser reconnects automatically with exponential backoff if WebSocket connection drops

### Deployment

- [x] **DEPL-01**: Application runs locally with PGLite (embedded Postgres in WASM) and filesystem storage
- [x] **DEPL-02**: Application runs in cloud with production Postgres and S3-compatible object storage (Cloudflare R2)
- [x] **DEPL-03**: Single-user cloud instance deployed and accessible at tedify.app

### Inherited from Slidev (verify, not implement)

- [ ] **SLVD-01**: Presenter mode works with generated slides (speaker notes, slide preview, remote sync)
- [ ] **SLVD-02**: Presentations can be exported to PDF via Playwright
- [ ] **SLVD-03**: Slides support transitions, click animations, code highlighting (Shiki), and dark mode

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Template System v2

- **TMPL-V2-01**: Save-as-template workflow — any slide becomes a reusable template with one command
- **TMPL-V2-02**: Template inheritance — base templates with variants sharing common structure

### Sync

- **SYNC-01**: Bidirectional local-to-cloud sync with conflict resolution
- **SYNC-02**: Background sync so changes on laptop appear on tedify.app automatically

### Automation

- **AUTO-01**: Saved workflow system — multi-step agent scripts triggered by name
- **AUTO-02**: Common animation workflows ("make background animate", "add browser frame")

### Component Library Expansion

- **COMP-V2-01**: Expanded component library beyond 20-30 starter set
- **COMP-V2-02**: AI-assisted component discovery (suggest components based on slide content)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| WYSIWYG drag-and-drop slide editor | Massive scope; Canva/Google spent years on this. Tedify model is agent-creates, human-tweaks via form fields. |
| AI content generation (prompt-to-slides) | The external agent (Claude, Cursor) has the AI brain. Tedify is the rendering/management layer, not the AI. |
| Multi-user auth / sign-up flows | Single user for MVP. Schema has user_id for future multi-tenancy. Add auth in Phase 3. |
| Collaborative real-time editing | OT/CRDT complexity. Single-user MVP. Defer to Phase 3. |
| Google Slides import/convert | Embed-by-reference gives 80% of value for 5% of effort. Import/convert in future phase. |
| Community component marketplace | Registry is the mechanism. Marketplace (accounts, publishing, reviews) requires users first. Phase 4+. |
| Mobile app | Web-only. Presentation use case is desktop/tablet. |
| Brand kit / design system enforcement | Team/enterprise feature. Single-user MVP doesn't need it. Themes handle visual consistency. |
| PPTX export with editable text | Slidev renders as images. A new export pipeline is not worth the effort. PDF is sufficient. |
| Slide analytics / audience tracking | Irrelevant to the authoring and presenting workflow. Defer indefinitely. |

## Architectural Constraints

These are not user-facing requirements but critical implementation decisions validated by research.

| Constraint | Rationale |
|------------|-----------|
| PGLite for local mode (not SQLite) | Drizzle ORM's `sqliteTable` and `pgTable` are incompatible APIs. PGLite eliminates the dual-dialect problem — one Postgres schema for both local and cloud. |
| Single Drizzle Postgres schema | `pgTable` definitions used for both PGLite (local) and postgres.js (cloud). No raw SQL. |
| pnpm monorepo, ESM throughout | `"type": "module"` in all package.json, `"moduleResolution": "bundler"` in all tsconfig. Prevents cross-package import errors. |
| `@tedify/core` as single operations layer | CLI and MCP are thin wrappers. Zero business logic in CLI or MCP packages. |
| StorageAdapter interface | LocalFS and S3 implementations. All file I/O is mode-agnostic. |
| MCP stdout → stderr redirection | All `console.log` redirected to stderr from line 1 of MCP entry point. Prevents JSON-RPC protocol corruption. |
| UnoCSS (not TailwindCSS) | Slidev bundles UnoCSS. Installing Tailwind separately causes conflicts. Use `@unocss/preset-wind3` for Tailwind-compatible utilities. |
| HTTP API for UI transport | UI communicates with @tedify/core via HTTP endpoints, not direct imports. Same transport in local and cloud modes. |
| Canonical asset URL scheme | `/@tedify-assets/` prefix rewritten at generation time. Local resolves to filesystem, cloud resolves to S3/R2. Designed in Phase 1, enforced in Phase 2. |
| Modular CLI/MCP registration | CLI commands and MCP tools use registration patterns (not hard-coded lists) so Phases 4 and 5 can extend without merge conflicts. |

## Spec Deviations

Changes from the original MVP specification, with rationale.

| Spec Feature | Change | Rationale |
|-------------|--------|-----------|
| SQLite for local mode | Replaced with PGLite | Drizzle ORM's `sqliteTable` and `pgTable` are incompatible APIs. PGLite eliminates dual-dialect problem. (Research: PITFALLS.md #1) |
| 25-35 MCP tools | Reduced to 8-10 initial tools | LLMs confuse overlapping tool names. Start minimal, expand as needed. (Research: PITFALLS.md #8) |
| `{{param}}` template syntax | Changed to `<<param>>` | Vue interprets `{{ }}` as reactive bindings, causing silent render failures. (Research: PITFALLS.md #3) |
| Save-as-template in MVP | Deferred to v2 (TMPL-V2-01) | Templates can be manually created in MVP. Save-as-template adds complexity before the system is proven. |
| Cloud deployment "from day one" | Architecture is cloud-ready from Phase 1 (PGLite = same Postgres dialect), actual deployment in Phase 7 | PGLite decision means the code is cloud-compatible from Phase 1 even though tedify.app deployment happens last. |
| WebSocket latency "200ms" | Relaxed to "within 1 second" (LIVE-01) | 200ms is aspirational; 1 second is the user-perceivable threshold. Actual implementation will likely be faster. |
| Turso as cloud option | Dropped; Postgres only | Postgres is safer for single-instance MVP. Turso excels at edge/read-heavy workloads not applicable here. |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| PRES-01 | Phase 1 | Complete |
| PRES-02 | Phase 1 | Complete |
| PRES-03 | Phase 1 | Complete |
| PRES-04 | Phase 1 | Complete |
| PRES-05 | Phase 1 | Complete |
| PRES-06 | Phase 1 | Complete |
| PRES-07 | Phase 1 | Complete |
| PRES-08 | Phase 2 | Complete |
| SLIDE-01 | Phase 1 | Complete |
| SLIDE-02 | Phase 1 | Complete |
| SLIDE-03 | Phase 1 | Complete |
| SLIDE-04 | Phase 1 | Complete |
| SLIDE-05 | Phase 1 | Complete |
| SLIDE-06 | Phase 1 | Complete |
| GEN-01 | Phase 2 | Complete |
| GEN-02 | Phase 2 | Complete |
| GEN-03 | Phase 2 | Complete |
| GEN-04 | Phase 2 | Complete |
| CLI-01 | Phase 2 | Complete |
| CLI-02 | Phase 2 | Complete |
| CLI-03 | Phase 4 | Complete |
| MCP-01 | Phase 3 | Complete |
| MCP-02 | Phase 4 | Complete |
| MCP-03 | Phase 4 | Complete |
| MCP-04 | Phase 3 | Complete |
| TMPL-01 | Phase 4 | Complete |
| TMPL-02 | Phase 4 | Complete |
| TMPL-03 | Phase 4 | Complete |
| TMPL-04 | Phase 4 | Complete |
| TMPL-05 | Phase 4 | Complete |
| COMP-01 | Phase 4 | Complete |
| COMP-02 | Phase 4 | Complete |
| COMP-03 | Phase 4 | Complete |
| COMP-04 | Phase 4 | Complete |
| COMP-05 | Phase 4 | Complete |
| GSLD-01 | Phase 5 | Complete |
| GSLD-02 | Phase 5 | Complete |
| GSLD-03 | Phase 5 | Complete |
| GSLD-04 | Phase 5 | Complete |
| API-01 | Phase 3 | Complete |
| ASSET-01 | Phase 1+2 | Complete |
| UI-01 | Phase 6 | Complete |
| UI-02 | Phase 6 | Complete |
| UI-03 | Phase 6 | Complete |
| UI-04 | Phase 6 | Complete |
| UI-05 | Phase 6 | Complete |
| LIVE-01 | Phase 3 | Complete |
| LIVE-02 | Phase 3 | Complete |
| DEPL-01 | Phase 1 | Complete |
| DEPL-02 | Phase 7 | Complete |
| DEPL-03 | Phase 7 | Complete |
| SLVD-01 | Phase 7 | Pending |
| SLVD-02 | Phase 7 | Pending |
| SLVD-03 | Phase 7 | Pending |

**Coverage:**
- v1 requirements: 54 total
- Mapped to phases: 54
- Unmapped: 0

---
*Requirements defined: 2026-03-13*
*Last updated: 2026-03-14 after Phase 3 plan revision (MCP-02, MCP-03 moved to Phase 4)*
