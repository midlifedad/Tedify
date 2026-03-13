# Architecture Patterns

**Domain:** Agentic-first presentation platform wrapping Slidev
**Researched:** 2026-03-13

## Recommended Architecture

Tedify is a five-layer system organized as a pnpm monorepo. The layers communicate through well-defined boundaries, with data flowing predominantly downward (agent/CLI/UI -> operations -> data -> files/Slidev) and events flowing upward (file changes -> WebSocket -> UI).

```
+-------------------------------------------------------------+
|  Layer 5: Presentation UI (Vue 3 SPA)                       |
|  Dashboard, Slide Overview, Editor, Template/Component       |
|  Browser, Presenter Mode                                    |
+-----+-------------------------------------------------------+
      | WebSocket (live reload)          | HTTP/API calls
      v                                  v
+-----+-------------------------------------------------------+
|  Layer 4: API Layer                                         |
|  +-----------------------+  +-----------------------------+ |
|  |  CLI (Commander.js)   |  |  MCP Server (stdio)         | |
|  |  tedify <noun> <verb> |  |  @modelcontextprotocol/sdk  | |
|  +-----------+-----------+  +-------------+---------------+ |
|              |                            |                  |
|              +----------+-----------------+                  |
|                         v                                    |
|  +------------------------------------------------------+   |
|  |  Operations Layer (shared business logic)             |   |
|  |  presentation-ops, slide-ops, template-ops,           |   |
|  |  component-ops, generation-pipeline                   |   |
|  +------------------------------------------------------+   |
+-----+-------------------------------------------------------+
      |
      v
+-----+-------------------------------------------------------+
|  Layer 2: Data Layer                                        |
|  +-------------------+  +--------------------------------+  |
|  | Drizzle ORM       |  | Storage Adapter                |  |
|  | PGLite (local)    |  | LocalFS (local) / S3 (cloud)   |  |
|  | Postgres (cloud)  |  |                                |  |
|  +-------------------+  +--------------------------------+  |
+-----+-------------------------------------------------------+
      |
      v
+-----+-------------------------------------------------------+
|  Layer 1: Presentation Engine (Slidev, pinned)              |
|  Markdown parsing, Vue rendering, transitions,              |
|  presenter mode, PDF export                                 |
|  Input: generated slides.md (build artifact)                |
+-------------------------------------------------------------+
```

**Layer 3 (Sync Layer) is deferred to Phase 2.** The MVP runs either local or cloud, not both simultaneously with sync.

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| **@tedify/core** | Operations layer: all business logic for presentations, slides, templates, components. Generation pipeline. | Data layer (Drizzle), Storage adapter, WebSocket server |
| **@tedify/db** | Drizzle schema, migrations, database connection factory. Exports typed query builders. | PGLite or Postgres driver |
| **@tedify/storage** | File/asset storage abstraction. LocalFS adapter and S3 adapter behind a common interface. | Local filesystem or S3 API |
| **@tedify/cli** | Commander.js CLI. Thin wrapper that parses args, calls @tedify/core operations, formats output. | @tedify/core |
| **@tedify/mcp** | MCP server. Thin wrapper that registers tools, calls @tedify/core operations, returns JSON. | @tedify/core |
| **@tedify/ui** | Vue 3 SPA served alongside Slidev. Dashboard, overview grid, editor, template/component browser. | @tedify/core (via API), WebSocket server |
| **@tedify/slidev-addon** | Slidev addon registering custom layouts and global components. Sits inside Slidev's component/layout resolution. | Slidev (via convention directories) |
| **@tedify/ws** | WebSocket server for live reload notifications. Emits slide-change events to connected browsers. | @tedify/core (listens for changes), UI (pushes events) |

### Data Flow

**Agent creates a slide (primary flow):**

```
1. Agent calls MCP tool `create_slide` with content, layout, presentation_id
   |
2. @tedify/mcp validates input, calls @tedify/core slideOps.create()
   |
3. @tedify/core:
   a. Inserts slide record into database (@tedify/db)
   b. Writes markdown file to storage (@tedify/storage)
   c. Calls generationPipeline.regenerate(presentation_id)
      - Reads all slides for presentation from DB (ordered by position)
      - Reads each slide's markdown file from storage
      - Concatenates with --- separators into slides.md
      - Writes slides.md to presentation directory
   d. Emits 'slide-changed' event to @tedify/ws
   |
4. @tedify/ws pushes WebSocket message to connected browsers
   |
5. Slidev's Vite HMR detects slides.md change, hot-reloads in browser
   |
6. MCP returns success JSON to agent
```

**User reorders slides via drag-and-drop:**

```
1. User drags slide in overview grid (vue-draggable-plus)
   |
2. @tedify/ui sends reorder request to @tedify/core
   |
3. @tedify/core:
   a. Updates position integers in database
   b. Calls generationPipeline.regenerate(presentation_id)
   c. Emits 'slide-changed' event
   |
4. Slidev hot-reloads with new slide order
```

**slides.md generation pipeline (critical path):**

```
Input:  Database (slide records ordered by position)
        + Storage (individual .md files)
        + Presentation config (theme, global settings)

Process:
  1. Query slides WHERE presentation_id = X ORDER BY position
  2. For each slide:
     - If native: read markdown file from storage
     - If embed: generate iframe markdown from embed_source JSON
  3. Build headmatter from presentation theme/settings
  4. Concatenate: headmatter + slide1 + "---" + slide2 + "---" + ...
  5. Write to <presentation-dir>/slides.md

Output: Single slides.md file (Slidev's expected input)

Trigger: Any slide CRUD operation, any reorder operation
Performance target: <50ms for 50 slides
```

## Monorepo Structure

```
tedify/
  pnpm-workspace.yaml
  package.json                    # Root: scripts, shared devDeps
  tsconfig.base.json              # Shared TS config
  drizzle.config.ts               # Drizzle Kit config
  .env                            # DB connection, S3 config
  packages/
    db/                           # @tedify/db
      src/
        schema.ts                 # Drizzle schema (Postgres dialect)
        connection.ts             # PGLite or Postgres factory
        migrate.ts                # Migration runner
      drizzle/                    # Generated migrations
      package.json
    storage/                      # @tedify/storage
      src/
        interface.ts              # StorageAdapter interface
        local.ts                  # LocalFS implementation
        s3.ts                     # S3 implementation
        factory.ts                # Create adapter from config
      package.json
    core/                         # @tedify/core
      src/
        operations/
          presentation.ts         # Presentation CRUD
          slide.ts                # Slide CRUD + reorder
          template.ts             # Template CRUD + apply
          component.ts            # Component registry ops
        pipeline/
          generate.ts             # slides.md generation
          watcher.ts              # chokidar file watching
        events.ts                 # Event emitter for change notifications
        config.ts                 # App configuration loading
      package.json
    cli/                          # @tedify/cli
      src/
        index.ts                  # Entry point
        commands/
          presentation.ts         # tedify presentation <verb>
          slide.ts                # tedify slide <verb>
          template.ts             # tedify template <verb>
          component.ts            # tedify component <verb>
        formatters/
          json.ts                 # --json output
          human.ts                # Human-readable output
      package.json
    mcp/                          # @tedify/mcp
      src/
        index.ts                  # MCP server entry (stdio)
        tools/
          slide-tools.ts          # Slide MCP tools
          presentation-tools.ts   # Presentation MCP tools
          template-tools.ts       # Template MCP tools
          component-tools.ts      # Component MCP tools
      package.json
    ui/                           # @tedify/ui
      src/
        App.vue
        views/
          Dashboard.vue           # Presentation card grid
          PresentationView.vue    # Slide overview + editor
        components/
          SlideGrid.vue           # Drag-and-drop overview
          SlideEditor.vue         # Inline Markdown editor
          TemplateBrowser.vue     # Template panel
          ComponentBrowser.vue    # Component panel
          EmbedBadge.vue          # Google Slides badge
        composables/
          useWebSocket.ts         # Live reload connection
          usePresentation.ts      # Presentation state
      package.json
    ws/                           # @tedify/ws
      src/
        server.ts                 # WebSocket server (ws library)
        events.ts                 # Event types
      package.json
    slidev-addon/                 # @tedify/slidev-addon
      components/                 # Auto-registered by Slidev
      layouts/                    # Custom Slidev layouts
      setup/
        main.ts                   # Vue app setup (plugin registration)
      package.json
  presentations/                  # Default workspace for presentations
    .gitkeep
```

## Critical Architecture Decision: PGLite Instead of SQLite

**Decision:** Use PGLite (embedded Postgres in WASM) for local mode instead of SQLite.

**Why this matters:** Drizzle ORM does NOT support a shared schema definition across SQLite and Postgres. The schema helpers are dialect-specific (`sqliteTable` vs `pgTable`). Maintaining two parallel schemas is a maintenance nightmare and bug factory. PGLite solves this entirely:

- **One schema dialect (Postgres)** used everywhere
- **One set of migrations** generated by Drizzle Kit
- **Zero Docker overhead** -- PGLite is just a WASM binary, 2.6MB gzipped
- **File-system persistence** in Node.js: `drizzle('path-to-data-dir')`
- **Same query behavior** as production Postgres
- **Drizzle has first-class PGLite support** via `drizzle-orm/pglite`

This eliminates the entire class of "works on SQLite but breaks on Postgres" bugs. The local vs cloud distinction becomes purely about the connection string and storage adapter, not the database dialect.

**Confidence: HIGH** -- Verified via Drizzle ORM official documentation and GitHub discussions confirming SQLite/Postgres schema incompatibility. PGLite verified via official docs.

## Patterns to Follow

### Pattern 1: Operations Layer as the Single Source of Truth

**What:** All business logic lives in `@tedify/core`. CLI and MCP are thin wrappers that parse input and format output. Neither CLI nor MCP contains business logic.

**When:** Every feature, every operation.

**Why:** Prevents logic duplication between CLI and MCP. Guarantees identical behavior. Makes testing straightforward -- test the operations layer, not the CLI parsing.

**Example:**
```typescript
// @tedify/core/src/operations/slide.ts
export async function createSlide(params: CreateSlideParams): Promise<Slide> {
  const slide = await db.insert(slides).values({
    id: generateId(),
    presentationId: params.presentationId,
    position: params.position ?? await getNextPosition(params.presentationId),
    title: params.title,
    slideType: 'native',
    layout: params.layout ?? 'default',
    markdownFilename: generateFilename(params.position, params.title),
  }).returning();

  await storage.writeFile(
    `${presentation.directoryPath}/slides/${slide.markdownFilename}`,
    params.content
  );

  await regenerateSlidesMd(params.presentationId);
  events.emit('slide-changed', { presentationId: params.presentationId });

  return slide;
}

// @tedify/cli/src/commands/slide.ts (thin wrapper)
program
  .command('slide create')
  .option('--presentation-id <id>', 'Target presentation')
  .option('--title <title>', 'Slide title')
  .option('--content <content>', 'Markdown content')
  .action(async (opts) => {
    const result = await createSlide(opts);
    output(result, opts.json);
  });

// @tedify/mcp/src/tools/slide-tools.ts (thin wrapper)
server.tool('create_slide', schema, async (params) => {
  const result = await createSlide(params);
  return { content: [{ type: 'text', text: JSON.stringify(envelope(result)) }] };
});
```

### Pattern 2: Storage Adapter Interface

**What:** Abstract all file/asset operations behind a `StorageAdapter` interface. Swap implementations based on deployment mode.

**When:** Any operation that reads or writes files (slide markdown, assets, generated slides.md).

**Example:**
```typescript
// @tedify/storage/src/interface.ts
export interface StorageAdapter {
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  listFiles(directory: string): Promise<string[]>;
  copyFile(src: string, dest: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  // Asset-specific
  putAsset(key: string, data: Buffer, contentType: string): Promise<string>;
  getAssetUrl(key: string): string;
}
```

### Pattern 3: Event-Driven Change Propagation

**What:** Operations emit events through a central event bus. The WebSocket server and file watcher subscribe to these events. No direct coupling between operations and notification.

**When:** Any mutation that should trigger UI refresh.

**Why:** Decouples the "something changed" signal from "who needs to know." Allows adding new consumers (e.g., future sync layer) without modifying operations code.

```typescript
// @tedify/core/src/events.ts
export const events = new EventEmitter();

// Event types
type TedifyEvent =
  | { type: 'slide-changed'; presentationId: string }
  | { type: 'presentation-updated'; presentationId: string }
  | { type: 'template-changed' }
  | { type: 'component-changed' };

// @tedify/ws/src/server.ts subscribes
events.on('slide-changed', ({ presentationId }) => {
  wss.clients.forEach(client => {
    client.send(JSON.stringify({ event: 'reload', presentationId }));
  });
});
```

### Pattern 4: Generated slides.md as Build Artifact

**What:** The `slides.md` file that Slidev reads is never edited by hand. It is regenerated from the database + individual slide files on every change. Slidev's Vite HMR picks up the file change automatically.

**When:** After every slide CRUD operation, reorder, template application.

**Why:** This is the bridge between Tedify's per-slide architecture and Slidev's single-file expectation. By treating slides.md as a build artifact, Tedify gets per-slide management while Slidev gets the file format it expects. No Slidev internals need to be modified.

### Pattern 5: Presentation-per-Directory Convention

**What:** Each presentation is an isolated directory containing its config, slides, and assets. The Slidev addon is symlinked or installed as a dependency within each presentation directory.

**When:** Presentation creation, serving, export.

**Why:** Isolation prevents cross-contamination. Each presentation can be served independently by Slidev. The directory structure aligns with how Slidev expects to find components and assets.

```
my-pitch-deck/
  tedify.json              # Presentation config (theme, etc.)
  slides.md                # Generated (build artifact, gitignored)
  slides/
    001-title.md           # Individual slide files (source of truth)
    002-problem.md
    003-solution.md
  assets/
    images/
    data/
  components/              # Slidev auto-registers from here
  layouts/                 # Custom layouts for this presentation
```

## Anti-Patterns to Avoid

### Anti-Pattern 1: Dual Schema Definitions (SQLite + Postgres)

**What:** Maintaining separate Drizzle schemas for SQLite (`sqliteTable`) and Postgres (`pgTable`).

**Why bad:** Schemas will diverge. Migration logic doubles. Edge-case SQL behavior differences cause production bugs that don't reproduce locally. Every new table or column change must be made in two places.

**Instead:** Use PGLite for local mode. One Postgres schema everywhere.

### Anti-Pattern 2: Business Logic in CLI or MCP Wrappers

**What:** Putting validation, database queries, or file operations directly in CLI command handlers or MCP tool handlers.

**Why bad:** Logic diverges between CLI and MCP. Testing requires mocking CLI/MCP infrastructure. Adding a third interface (e.g., HTTP API for cloud) means duplicating again.

**Instead:** CLI and MCP are input parsers and output formatters. All logic in @tedify/core.

### Anti-Pattern 3: Forking or Patching Slidev

**What:** Modifying Slidev source code to add Tedify features.

**Why bad:** Slidev releases every 2-3 weeks. Every fork merge becomes a conflict. Bug reports to Slidev don't reproduce. Upgrade path breaks.

**Instead:** Extend via Slidev's plugin/addon/component system. The file-based interface (slides.md) is the contract. Custom layouts and components go in the addon package.

### Anti-Pattern 4: Direct Database Access from UI

**What:** Having the Vue SPA query the database directly or bypass the operations layer.

**Why bad:** Breaks the abstraction layer. UI becomes coupled to database internals. Cloud mode requires a different data path, splitting the codebase.

**Instead:** UI communicates via API calls to @tedify/core operations (via lightweight HTTP endpoints or IPC in local mode). Same endpoints serve both local and cloud.

### Anti-Pattern 5: Editing slides.md Directly

**What:** Users or agents modifying the generated slides.md file instead of individual slide files.

**Why bad:** Changes are overwritten on next regeneration. Database ordering gets out of sync with file content. No way to track per-slide history.

**Instead:** All modifications go through slide operations (which write individual files and regenerate slides.md).

## Suggested Build Order

The build order is driven by dependency chains. You cannot build higher layers until lower layers exist.

```
Phase 1: Foundation (DB + Storage + Core skeleton)
  ├── @tedify/db (schema, PGLite connection, migrations)
  ├── @tedify/storage (LocalFS adapter first, interface defined)
  └── @tedify/core (config, events, presentation + slide operations skeleton)

Phase 2: Generation Pipeline + CLI
  ├── @tedify/core pipeline (slides.md generation from DB + files)
  ├── @tedify/cli (presentation + slide commands)
  └── @tedify/slidev-addon (minimal: custom layouts)

Phase 3: MCP Server + Live Reload
  ├── @tedify/mcp (all tool definitions, wrapping @tedify/core)
  ├── @tedify/ws (WebSocket server for live reload)
  └── @tedify/core watcher (chokidar integration for external file changes)

Phase 4: Templates + Components
  ├── @tedify/core template operations
  ├── @tedify/core component registry operations
  ├── CLI + MCP template and component commands/tools
  └── Built-in templates + curated component starter set

Phase 5: Google Slides Embed
  ├── Embed slide type in @tedify/core
  ├── URL parsing + iframe generation
  └── CLI + MCP embed commands/tools

Phase 6: UI Layer
  ├── @tedify/ui dashboard
  ├── Slide overview grid with drag-and-drop (vue-draggable-plus)
  ├── Inline editor
  ├── Template & component browser panel
  └── WebSocket live reload integration

Phase 7: Cloud Deployment
  ├── @tedify/storage S3 adapter
  ├── @tedify/db Postgres connection (production driver, not PGLite)
  ├── API server (HTTP endpoints for cloud UI)
  └── Deploy to tedify.app
```

**Why this order:**

1. **DB + Storage + Core first** because everything depends on them. You cannot write a CLI command or MCP tool without operations to call.
2. **Generation pipeline + CLI before MCP** because the CLI is the fastest way to test the pipeline manually. CLI drives rapid iteration on the core.
3. **MCP after CLI** because both wrap the same operations. The CLI validates the operations layer, then MCP wraps it for agents.
4. **Templates + Components after basic CRUD** because they build on the slide/presentation operations. You need working slide creation before you can apply templates.
5. **Google Slides embed is independent** of templates/components but depends on the slide operations layer.
6. **UI last for core features** because the CLI and MCP are the primary interfaces. The UI can be built in parallel once the API shape is stable, but it is the lowest priority for an agentic-first platform.
7. **Cloud deployment last** because PGLite means local mode uses the same Postgres dialect. The cloud migration is swapping the connection string and adding the S3 adapter, not rewriting schemas.

## Scalability Considerations

| Concern | Local (1 user) | Cloud (1 user MVP) | Cloud (multi-user future) |
|---------|----------------|--------------------|-----------------------------|
| Database | PGLite, file-backed | Postgres, single instance | Postgres, connection pooling |
| Storage | Local filesystem | S3 with CDN | S3 with per-user prefixes |
| Slide generation | Synchronous, <50ms | Synchronous, queue if >100 slides | Async worker queue |
| WebSocket | Single connection | Single connection | Connection pool per user |
| Slidev rendering | Local dev server | Server-rendered or SPA per presentation | On-demand rendering, cached |
| Concurrent edits | N/A | N/A (single user) | Operational transforms (Phase 3) |

## Sources

- [Slidev Directory Structure](https://sli.dev/custom/directory-structure) -- Component, layout, and setup conventions
- [Slidev Components in Slides](https://sli.dev/guide/component) -- Custom component registration
- [Slidev Vite Configuration](https://sli.dev/custom/config-vite) -- Plugin system
- [Drizzle ORM PGLite](https://orm.drizzle.team/docs/connect-pglite) -- PGLite connection setup
- [Drizzle ORM Schema Discussion #3396](https://github.com/drizzle-team/drizzle-orm/discussions/3396) -- Confirms no cross-dialect shared schema
- [PGLite Documentation](https://pglite.dev/docs/orm-support) -- ORM support and capabilities
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) -- Official SDK, server architecture
- [MCP SDK npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk) -- Package and version info
- [Commander.js](https://github.com/tj/commander.js) -- CLI framework
- [vue-draggable-plus](https://github.com/Alfred-Skyblue/vue-draggable-plus) -- Vue 3 drag-and-drop
- [chokidar](https://github.com/paulmillr/chokidar) -- File watching
- [pnpm Workspaces](https://pnpm.io/workspaces) -- Monorepo workspace protocol
