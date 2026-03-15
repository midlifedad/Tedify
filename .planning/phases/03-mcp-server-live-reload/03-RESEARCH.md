# Phase 3: MCP Server & Live Reload - Research

**Researched:** 2026-03-13
**Domain:** MCP protocol server (stdio), WebSocket live reload, HTTP REST API
**Confidence:** HIGH

## Summary

Phase 3 adds three new packages to the Tedify monorepo: `@tedify/mcp` (MCP server over stdio), `@tedify/server` (HTTP API + WebSocket live reload), and the glue to connect them all to the existing `@tedify/core` operations layer. The existing codebase has 14 CRUD operations with a clean dependency-injection pattern (db + storage as args), which makes wrapping them as MCP tools and HTTP endpoints straightforward -- each tool/endpoint is a thin adapter over core operations.

The MCP TypeScript SDK (`@modelcontextprotocol/sdk` v1.25.x) provides `McpServer` and `StdioServerTransport` with a `registerTool()` API that accepts Zod schemas. Tools are registered individually, making modular registration natural -- each tool can live in its own file and be imported/registered by a central entry point. The critical constraint is that **all stdout must be reserved for JSON-RPC** -- `console.log` must be replaced with `console.error` from line 1 of the MCP entry point.

For the HTTP API and WebSocket server, Hono (v4.12.x) with `@hono/node-server` and `@hono/node-ws` is the recommended stack. Hono is TypeScript-first, zero-dependency, ultralight (~14kB), and supports WebSocket natively through the `@hono/node-ws` adapter. This means a single HTTP server handles both REST endpoints and WebSocket connections, simplifying the architecture. The `ws` npm package (v8.x) is the underlying WebSocket implementation used by `@hono/node-ws`.

**Primary recommendation:** Create a `@tedify/server` package that hosts both the HTTP API (Hono routes wrapping @tedify/core ops) and WebSocket live reload (broadcast on slide/presentation changes). Create a separate `@tedify/mcp` package for the stdio MCP server. Both packages are thin wrappers over @tedify/core with zero business logic of their own.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| MCP-01 | Agent can perform all slide and presentation operations via MCP tool calls over stdio transport | MCP SDK `registerTool()` + `StdioServerTransport` wrapping all 14 @tedify/core operations |
| MCP-02 | Agent can discover and apply templates via MCP tool calls | Modular tool registration allows Phase 4 to add template tools without modifying existing code |
| MCP-03 | Agent can search and query components via MCP tool calls | Same modular registration pattern -- stub extensibility in Phase 3, implement in Phase 4 |
| MCP-04 | MCP server starts with 8-10 core tools; all stdout redirected to stderr | `StdioServerTransport` handles JSON-RPC on stdout; redirect `console.log` to stderr at entry point |
| LIVE-01 | Slide changes push browser reload via WebSocket within 1 second | Hono + @hono/node-ws WebSocket server; core ops trigger broadcast after mutation |
| LIVE-02 | Browser reconnects automatically with exponential backoff if WebSocket drops | Client-side reconnection logic with exponential backoff + jitter |
| API-01 | HTTP API server exposes all @tedify/core operations as REST endpoints | Hono REST routes with JSON request/response, same DI pattern as CLI |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@modelcontextprotocol/sdk` | ^1.25.0 | MCP server implementation (McpServer, StdioServerTransport) | Official MCP TypeScript SDK; the only maintained SDK for MCP servers |
| `zod` | ^3.25.0 | Schema validation for MCP tool inputs | Required peer dependency of @modelcontextprotocol/sdk |
| `hono` | ^4.12.0 | HTTP framework for REST API + WebSocket | TypeScript-first, ultralight (~14kB), web-standards-based, Zod validator middleware |
| `@hono/node-server` | ^1.19.0 | Node.js HTTP adapter for Hono | Official Hono adapter for Node.js runtime |
| `@hono/node-ws` | latest | WebSocket support for Hono on Node.js | Official Hono WebSocket adapter; wraps `ws` internally |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `ws` | ^8.19.0 | WebSocket implementation (peer dep of @hono/node-ws) | Installed automatically; used internally by @hono/node-ws |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hono | Express | Express is heavier, no native TS types, no built-in WebSocket, no Zod integration |
| Hono | Fastify | Fastify is faster for pure throughput but heavier; Hono's WebSocket integration is cleaner |
| @hono/node-ws | raw `ws` | Using raw ws requires manual HTTP upgrade handling; @hono/node-ws integrates cleanly |
| Single @tedify/server | Separate HTTP + WS packages | Single package is simpler; both need the same db/storage context |

**Installation:**
```bash
# In packages/mcp/
pnpm add @modelcontextprotocol/sdk zod

# In packages/server/
pnpm add hono @hono/node-server @hono/node-ws

# Both packages depend on:
pnpm add @tedify/core@workspace:*
```

## Architecture Patterns

### Recommended Project Structure
```
packages/
  mcp/
    package.json
    tsconfig.json
    src/
      index.ts          # Entry point: redirect stdout, create server, connect transport
      server.ts         # McpServer creation + tool registration orchestration
      tools/
        index.ts        # Re-exports all tool registration functions
        presentation.ts # registerPresentationTools(server, db, storage)
        slide.ts        # registerSlideTools(server, db, storage)
        generation.ts   # registerGenerationTools(server, db, storage)
      __tests__/
        mcp.test.ts     # Tool handler unit tests
  server/
    package.json
    tsconfig.json
    src/
      index.ts          # Entry point: create Hono app, start server
      app.ts            # Hono app factory (for testing)
      routes/
        index.ts        # Route registration
        presentations.ts # /api/presentations/* routes
        slides.ts       # /api/slides/* routes
        generation.ts   # /api/generate/* routes
      ws/
        index.ts        # WebSocket setup + broadcast logic
        client.ts       # Browser-side reconnecting WebSocket (serves as static JS)
      lib/
        context.ts      # Shared db/storage context (reuses pattern from CLI)
      __tests__/
        api.test.ts     # HTTP route tests
        ws.test.ts      # WebSocket broadcast tests
```

### Pattern 1: MCP Tool Registration (Modular)
**What:** Each domain (presentations, slides, generation) registers its own tools on the McpServer instance.
**When to use:** Always -- this is the extensibility mechanism for Phases 4 and 5.
**Example:**
```typescript
// Source: Official MCP TypeScript SDK docs + project pattern
// packages/mcp/src/tools/presentation.ts

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { Database, StorageAdapter } from '@tedify/core';
import { createPresentation, listPresentations, getPresentation /* ... */ } from '@tedify/core';

export function registerPresentationTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter
): void {
  server.registerTool(
    'create_presentation',
    {
      description: 'Create a new presentation with a title and optional description',
      inputSchema: {
        title: z.string().describe('Presentation title'),
        description: z.string().optional().describe('Presentation description'),
        theme: z.string().optional().describe('Slidev theme name'),
      },
    },
    async ({ title, description, theme }) => {
      const result = await createPresentation(db, storage, { title, description, theme });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.registerTool(
    'list_presentations',
    {
      description: 'List all active (non-archived) presentations',
      inputSchema: {},
    },
    async () => {
      const result = await listPresentations(db);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  // ... additional presentation tools
}
```

### Pattern 2: MCP Entry Point (stdout Redirect)
**What:** The MCP entry point must redirect console.log to stderr before any other code runs.
**When to use:** Always -- this is a hard protocol requirement.
**Example:**
```typescript
// Source: Official MCP docs - CRITICAL for stdio transport
// packages/mcp/src/index.ts

#!/usr/bin/env node

// CRITICAL: Redirect stdout to stderr FIRST, before any imports
// that might use console.log during module initialization.
const _origLog = console.log;
console.log = console.error;

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createTedifyMcpServer } from './server.js';

async function main() {
  const { server } = await createTedifyMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Tedify MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
```

### Pattern 3: HTTP API Routes (Hono)
**What:** Thin Hono routes wrapping @tedify/core operations.
**When to use:** For all API-01 REST endpoints.
**Example:**
```typescript
// Source: Hono official docs + project DI pattern
// packages/server/src/routes/presentations.ts

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import {
  createPresentation, listPresentations, getPresentation,
  updatePresentation, searchPresentations, archivePresentation,
  deletePresentation
} from '@tedify/core';

export function presentationRoutes(db: Database, storage: StorageAdapter): Hono {
  const app = new Hono();

  app.post('/', async (c) => {
    const body = await c.req.json();
    const result = await createPresentation(db, storage, body);
    return c.json({ ok: true, data: result }, 201);
  });

  app.get('/', async (c) => {
    const result = await listPresentations(db);
    return c.json({ ok: true, data: result });
  });

  app.get('/:id', async (c) => {
    const result = await getPresentation(db, c.req.param('id'));
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    return c.json({ ok: true, data: result });
  });

  // ... update, search, archive, delete

  return app;
}
```

### Pattern 4: WebSocket Live Reload
**What:** WebSocket server that broadcasts reload signals when slides change. Browser client auto-reconnects with exponential backoff.
**When to use:** For LIVE-01 and LIVE-02 requirements.
**Example:**
```typescript
// Source: @hono/node-ws docs
// packages/server/src/ws/index.ts

import { createNodeWebSocket } from '@hono/node-ws';
import type { Hono } from 'hono';

export function setupWebSocket(app: Hono) {
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app });

  const clients = new Set<WebSocket>();

  app.get('/ws', upgradeWebSocket(() => ({
    onOpen(_event, ws) {
      clients.add(ws.raw as unknown as WebSocket);
    },
    onClose(_event, ws) {
      clients.delete(ws.raw as unknown as WebSocket);
    },
  })));

  function broadcast(event: string, data?: unknown) {
    const message = JSON.stringify({ event, data, timestamp: Date.now() });
    for (const client of clients) {
      try { client.send(message); } catch { clients.delete(client); }
    }
  }

  return { injectWebSocket, broadcast };
}
```

### Pattern 5: Notification Hook (Core -> Server)
**What:** After a mutation in the HTTP API, the route handler calls `broadcast()` to notify connected browsers.
**When to use:** Every mutating HTTP endpoint (create, update, delete slide/presentation).
**Example:**
```typescript
// In the HTTP route handler:
app.post('/', async (c) => {
  const body = await c.req.json();
  const result = await createSlide(db, storage, body);
  // Trigger manifest regeneration
  await generateManifest(db, storage, body.presentationId);
  // Notify browsers
  broadcast('slide:created', { slideId: result.id, presentationId: body.presentationId });
  return c.json({ ok: true, data: result }, 201);
});
```

### Pattern 6: Browser-Side Reconnecting WebSocket
**What:** Client-side JavaScript that reconnects with exponential backoff + jitter.
**When to use:** Served as a static script or inline in the Slidev integration.
**Example:**
```typescript
// packages/server/src/ws/client.ts (served as static JS or injected)
function createReconnectingWebSocket(url: string) {
  let ws: WebSocket | null = null;
  let attempt = 0;
  const maxDelay = 30000;

  function connect() {
    ws = new WebSocket(url);

    ws.onopen = () => {
      attempt = 0; // Reset on successful connection
      console.log('[tedify] WebSocket connected');
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.event?.startsWith('slide:') || msg.event?.startsWith('presentation:')) {
        // Trigger Slidev HMR or page reload
        window.location.reload();
      }
    };

    ws.onclose = () => {
      const delay = Math.min(1000 * Math.pow(2, attempt), maxDelay);
      const jitter = delay * 0.1 * Math.random();
      attempt++;
      console.log(`[tedify] Reconnecting in ${Math.round(delay + jitter)}ms...`);
      setTimeout(connect, delay + jitter);
    };
  }

  connect();
  return { close: () => ws?.close() };
}
```

### Anti-Patterns to Avoid
- **console.log in MCP entry point:** Any stdout output corrupts JSON-RPC protocol. Use `console.error` exclusively.
- **Business logic in MCP tools or HTTP routes:** Both are thin wrappers. All logic stays in @tedify/core.
- **Hard-coded tool list:** Tools must be registered via modular functions so Phases 4/5 can extend without merge conflicts.
- **Polling for changes instead of WebSocket push:** Polling adds latency and load. WebSocket broadcast is the correct pattern.
- **Separate HTTP and WebSocket servers:** Use a single Hono server with @hono/node-ws for both. Avoids port conflicts and simplifies startup.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| MCP protocol handling | Custom JSON-RPC parser | `@modelcontextprotocol/sdk` | Protocol is complex (capabilities negotiation, tool discovery, etc.) |
| Stdio transport | Custom stdin/stdout reader | `StdioServerTransport` from SDK | Handles buffering, message framing, error handling |
| Tool schema validation | Manual JSON Schema | Zod schemas via `registerTool()` | SDK converts Zod to JSON Schema automatically for tool discovery |
| WebSocket reconnection | Custom retry logic from scratch | Exponential backoff pattern (well-documented) | Easy to get wrong (thundering herd, missing jitter, no max delay) |
| HTTP routing | Custom request parser | Hono | Handles path params, query strings, body parsing, error handling |
| WebSocket upgrade | Manual HTTP upgrade | `@hono/node-ws` | Handles upgrade negotiation, integrates with Hono middleware |

**Key insight:** Phase 3 is entirely about wrapping existing @tedify/core operations in protocol adapters (MCP, HTTP, WebSocket). Zero new business logic should be written. If you find yourself writing data manipulation code, it belongs in @tedify/core.

## Common Pitfalls

### Pitfall 1: stdout Corruption in MCP Server
**What goes wrong:** Any `console.log()` call writes to stdout, which is reserved for JSON-RPC messages. This corrupts the protocol and the MCP client fails silently or throws parse errors.
**Why it happens:** Node.js default `console.log` writes to stdout. Library code, debug statements, or imported modules may call console.log during initialization.
**How to avoid:** Redirect `console.log = console.error` at the very first line of the MCP entry point, before any imports. Test by running the MCP server and verifying only valid JSON-RPC appears on stdout.
**Warning signs:** MCP client shows "parse error" or "connection failed"; tools appear to register but fail on invocation.

### Pitfall 2: MCP Tool Name Confusion for LLMs
**What goes wrong:** Tool names that are too similar (e.g., `slide_update` vs `slide_edit`) cause LLMs to call the wrong tool. Too many tools (>15) overwhelm the LLM's tool selection.
**Why it happens:** LLMs use tool names and descriptions for selection. Ambiguous names or large tool sets degrade accuracy.
**How to avoid:** Use clear, distinct verb-noun names: `create_presentation`, `update_slide`, `list_slides`. Limit to 8-10 tools in Phase 3. Descriptions should be concise and action-oriented.
**Warning signs:** Agent calls wrong tool, or calls a tool with parameters meant for a different tool.

### Pitfall 3: Shared Database Context Between MCP and HTTP Server
**What goes wrong:** MCP and HTTP server try to share a PGLite database, but PGLite does not support concurrent access from multiple processes.
**Why it happens:** PGLite uses filesystem-level locks. Two processes opening the same data directory causes corruption or lock contention.
**How to avoid:** MCP server and HTTP/WS server are separate processes. Each creates its own PGLite instance pointing to the same data directory. PGLite handles this correctly because it uses WAL mode. However, if both need to run simultaneously, they must use the same process or use a proper client-server database. For Phase 3, the HTTP/WS server is the primary process; the MCP server runs separately and communicates via its own context.
**Warning signs:** "database locked" errors, data not appearing across processes.

### Pitfall 4: WebSocket Thundering Herd on Reconnect
**What goes wrong:** If the WebSocket server restarts, all clients reconnect simultaneously, overwhelming the server.
**Why it happens:** Fixed retry delays cause synchronized reconnection attempts.
**How to avoid:** Add random jitter to exponential backoff: `delay = baseDelay * 2^attempt + random(0, baseDelay * 0.1)`.
**Warning signs:** Server CPU spike on restart; clients fail to reconnect.

### Pitfall 5: Missing Manifest Regeneration After Mutations
**What goes wrong:** An MCP tool or HTTP endpoint creates/deletes/reorders slides but forgets to call `generateManifest()`, so slides.md becomes stale and Slidev shows old content.
**Why it happens:** The generation step is separate from CRUD operations by design (Phase 2 decision).
**How to avoid:** Every mutation endpoint that affects slide structure (create, delete, reorder, duplicate) must call `generateManifest()` after the operation. Create a helper wrapper that handles this automatically.
**Warning signs:** Slides appear in the database but not in the browser; stale content after changes.

### Pitfall 6: PGLite Schema Push Race Condition
**What goes wrong:** The server starts accepting requests before PGLite has finished applying the schema via `pushSchema()`.
**Why it happens:** `pushSchema()` is async and may take a moment. If requests arrive before it completes, queries fail.
**How to avoid:** Ensure `pushSchema()` completes before the HTTP server starts listening. Use the same `getContext()` lazy-init pattern from the CLI.
**Warning signs:** "relation does not exist" errors on first request after cold start.

## Code Examples

### MCP Server Factory (Testable)
```typescript
// Source: MCP SDK official docs + project convention
// packages/mcp/src/server.ts

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createDatabase, LocalFSAdapter, type Database, type StorageAdapter } from '@tedify/core';
import { registerPresentationTools } from './tools/presentation.js';
import { registerSlideTools } from './tools/slide.js';
import { registerGenerationTools } from './tools/generation.js';

export interface TedifyMcpContext {
  server: McpServer;
  db: Database;
  storage: StorageAdapter;
}

export async function createTedifyMcpServer(): Promise<TedifyMcpContext> {
  const baseDir = process.env['TEDIFY_DATA_DIR'] ?? './data';
  const db = createDatabase({ mode: 'local', dataDir: `${baseDir}/pglite` });

  // Push schema
  try {
    const { pushSchema } = await import('drizzle-kit/api');
    const coreModule = await import('@tedify/core');
    const schema = {
      presentations: coreModule.presentations,
      slides: coreModule.slides,
      templates: coreModule.templates,
      components: coreModule.components,
      assets: coreModule.assets,
    };
    const { apply } = await pushSchema(schema, db as any);
    await apply();
  } catch { /* fallback handled elsewhere */ }

  const storage = new LocalFSAdapter(`${baseDir}/presentations`);

  const server = new McpServer({
    name: 'tedify',
    version: '0.1.0',
  });

  // Modular tool registration
  registerPresentationTools(server, db, storage);
  registerSlideTools(server, db, storage);
  registerGenerationTools(server, db, storage);

  return { server, db, storage };
}
```

### Hono App Factory (Testable)
```typescript
// Source: Hono official Node.js docs
// packages/server/src/app.ts

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Database, StorageAdapter } from '@tedify/core';
import { presentationRoutes } from './routes/presentations.js';
import { slideRoutes } from './routes/slides.js';
import { generationRoutes } from './routes/generation.js';
import { setupWebSocket } from './ws/index.js';

export function createApp(db: Database, storage: StorageAdapter) {
  const app = new Hono();

  // Middleware
  app.use('*', cors());

  // WebSocket
  const { injectWebSocket, broadcast } = setupWebSocket(app);

  // REST routes (pass broadcast for mutation notifications)
  app.route('/api/presentations', presentationRoutes(db, storage, broadcast));
  app.route('/api/slides', slideRoutes(db, storage, broadcast));
  app.route('/api/generate', generationRoutes(db, storage, broadcast));

  // Health check
  app.get('/api/health', (c) => c.json({ ok: true, version: '0.1.0' }));

  return { app, injectWebSocket, broadcast };
}
```

### MCP Tool Definitions (8-10 Core Tools)
```
Phase 3 MCP tools (8-10 core):
1. create_presentation  - Create new presentation (title, description?, theme?)
2. list_presentations   - List all active presentations
3. get_presentation     - Get presentation details by ID
4. update_presentation  - Update title/description/theme
5. delete_presentation  - Delete presentation and all slides
6. create_slide         - Create slide with Markdown content in a presentation
7. update_slide         - Update slide content/title/layout
8. delete_slide         - Delete a slide
9. list_slides          - List all slides for a presentation
10. generate_manifest   - Regenerate slides.md for a presentation

Reserved for Phase 4 extension:
- search_templates, apply_template
- search_components, get_component

Reserved for Phase 5 extension:
- embed_google_slide
```

### HTTP API Route Map
```
REST Endpoints (matching @tedify/core operations):

POST   /api/presentations           - createPresentation
GET    /api/presentations           - listPresentations
GET    /api/presentations/:id       - getPresentation
PATCH  /api/presentations/:id       - updatePresentation
GET    /api/presentations/search    - searchPresentations (query param: ?q=)
POST   /api/presentations/:id/archive - archivePresentation
DELETE /api/presentations/:id       - deletePresentation

POST   /api/slides                  - createSlide
GET    /api/slides/:id              - getSlide
PATCH  /api/slides/:id              - updateSlide
DELETE /api/slides/:id              - deleteSlide
GET    /api/presentations/:id/slides - listSlides
PUT    /api/presentations/:id/slides/reorder - reorderSlides
POST   /api/slides/:id/duplicate    - duplicateSlide

POST   /api/generate/:presentationId - generateManifest

GET    /ws                          - WebSocket upgrade endpoint
GET    /api/health                  - Health check
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SSE (Server-Sent Events) for MCP | Stdio + Streamable HTTP transports | MCP SDK v1.x (2025) | SSE deprecated in favor of Streamable HTTP; stdio remains primary for local tools |
| Express for HTTP APIs | Hono (Web Standards-based) | 2024-2025 | Lighter, faster, TypeScript-first, multi-runtime |
| socket.io for WebSocket | ws library (raw) or @hono/node-ws | 2023+ | socket.io adds unnecessary abstraction; ws is the standard |

**Deprecated/outdated:**
- SSE transport for MCP: Deprecated in favor of Streamable HTTP. For Tedify's local use case, stdio is correct.
- `@modelcontextprotocol/sdk` v2.x: Anticipated Q1 2026 but not yet released. Use v1.25.x.

## Open Questions

1. **PGLite Concurrent Access Between MCP and Server Processes**
   - What we know: PGLite uses filesystem storage with WAL mode. The MCP server and HTTP/WS server may run as separate processes.
   - What's unclear: Whether two PGLite instances pointing to the same data directory can operate safely concurrently in all scenarios.
   - Recommendation: For Phase 3, accept that MCP and server may share the same data dir. PGLite's WAL mode should handle reads safely. If issues arise, the HTTP server could expose an internal RPC that MCP calls instead of direct DB access. Test concurrent access early.

2. **Slidev HMR vs Full Page Reload**
   - What we know: Slidev has built-in HMR via Vite. Our manifest uses `src:` imports, so changes to individual slide files trigger HMR automatically.
   - What's unclear: Whether the WebSocket `reload` signal should trigger Slidev's native HMR or a full page reload. Native HMR may already handle slide content changes.
   - Recommendation: Start with the WebSocket broadcast triggering a page reload. If Slidev's HMR already catches file changes (since we write to disk), the WebSocket may only be needed for structural changes (add/delete/reorder). Test empirically.

3. **Where Does the WebSocket Client Script Run?**
   - What we know: The browser viewing the Slidev presentation needs the reconnecting WebSocket client.
   - What's unclear: How to inject the client script into the Slidev rendering. Options: Vite plugin, Slidev addon, or a separate iframe/overlay.
   - Recommendation: Since `tedify serve` already uses Slidev's programmatic API, add a Vite plugin that injects the WebSocket client script. This integrates cleanly with Slidev's build pipeline.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.x |
| Config file | `vitest.config.ts` (root-level, already exists) |
| Quick run command | `pnpm vitest run --reporter=verbose` |
| Full suite command | `pnpm vitest run` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| MCP-01 | MCP tools wrap all core ops | unit | `pnpm vitest run packages/mcp/src/__tests__/tools.test.ts -x` | Wave 0 |
| MCP-04 | Stdout redirect, no JSON-RPC corruption | unit | `pnpm vitest run packages/mcp/src/__tests__/stdio.test.ts -x` | Wave 0 |
| MCP-04 | 8-10 tools registered, modular pattern | unit | `pnpm vitest run packages/mcp/src/__tests__/registration.test.ts -x` | Wave 0 |
| API-01 | HTTP endpoints return correct data | integration | `pnpm vitest run packages/server/src/__tests__/api.test.ts -x` | Wave 0 |
| LIVE-01 | WebSocket broadcast on mutations | integration | `pnpm vitest run packages/server/src/__tests__/ws.test.ts -x` | Wave 0 |
| LIVE-02 | Client reconnect with backoff | unit | `pnpm vitest run packages/server/src/__tests__/reconnect.test.ts -x` | Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm vitest run --reporter=verbose`
- **Per wave merge:** `pnpm vitest run` (full suite -- should include all 89 existing + new Phase 3 tests)
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/mcp/package.json` -- new package scaffolding
- [ ] `packages/mcp/tsconfig.json` -- extends tsconfig.base.json
- [ ] `packages/mcp/src/__tests__/tools.test.ts` -- MCP tool handler unit tests
- [ ] `packages/mcp/src/__tests__/stdio.test.ts` -- stdout redirect verification
- [ ] `packages/server/package.json` -- new package scaffolding
- [ ] `packages/server/tsconfig.json` -- extends tsconfig.base.json
- [ ] `packages/server/src/__tests__/api.test.ts` -- HTTP endpoint integration tests
- [ ] `packages/server/src/__tests__/ws.test.ts` -- WebSocket broadcast tests
- [ ] Update `vitest.config.ts` include pattern to cover `packages/*/src/**/*.test.ts` (already does)
- [ ] Update `pnpm-workspace.yaml` to include new packages (already covers `packages/*`)

## Sources

### Primary (HIGH confidence)
- [MCP Official Build Server Guide](https://modelcontextprotocol.io/docs/develop/build-server) - Complete TypeScript MCP server example with registerTool, StdioServerTransport, Zod schemas
- [MCP TypeScript SDK GitHub](https://github.com/modelcontextprotocol/typescript-sdk) - Official repository, API docs, server.md
- [@modelcontextprotocol/sdk npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk) - v1.25.3, peer dep on zod
- [Hono Official Docs](https://hono.dev/docs) - Node.js setup, routing, middleware, WebSocket
- [Hono Node.js Getting Started](https://hono.dev/docs/getting-started/nodejs) - serve(), port config, static files
- [@hono/node-ws npm](https://www.npmjs.com/package/@hono/node-ws) - WebSocket adapter for Hono on Node.js
- [ws npm](https://www.npmjs.com/package/ws) - v8.19.0, standard WebSocket for Node.js

### Secondary (MEDIUM confidence)
- [MCPcat: Unit Testing MCP Servers](https://mcpcat.io/guides/writing-unit-tests-mcp-servers/) - Testing patterns for MCP tool handlers
- [MCPcat: Building stdio MCP Servers](https://mcpcat.io/guides/building-stdio-mcp-server/) - Stdout/stderr separation best practices
- [Hono vs Fastify comparison](https://betterstack.com/community/guides/scaling-nodejs/hono-vs-fastify/) - Framework comparison for informed choice

### Tertiary (LOW confidence)
- MCP SDK v2 timeline: "anticipated Q1 2026" -- not yet released, use v1.25.x

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries verified via npm and official docs; versions confirmed current
- Architecture: HIGH - Patterns derived from official MCP SDK examples and existing project conventions (DI pattern, modular registration)
- Pitfalls: HIGH - stdout corruption is well-documented; tool naming from MCP best practices; PGLite concurrency from project experience

**Research date:** 2026-03-13
**Valid until:** 2026-04-13 (stable stack; MCP SDK v2 may land but v1.x will remain supported)
