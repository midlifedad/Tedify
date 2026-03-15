---
phase: 03-mcp-server-live-reload
plan: 02
subsystem: api
tags: [hono, websocket, rest-api, live-reload, http, cors]

# Dependency graph
requires:
  - phase: 01-data-layer
    provides: PGLite + Drizzle schema, StorageAdapter, CRUD operations
  - phase: 02-generation-pipeline
    provides: generateManifest, CLI context pattern
provides:
  - "@tedify/server package with 15 REST endpoints + health check + WebSocket /ws"
  - "WebSocket broadcast on all mutations with { event, data, timestamp } format"
  - "Browser reconnection client with exponential backoff + jitter (max 30s)"
  - "Hono app factory (createApp) for testable server setup"
affects: [06-dashboard-ui, 07-cloud-deployment]

# Tech tracking
tech-stack:
  added: [hono, "@hono/node-server", "@hono/node-ws"]
  patterns: [hono-app-factory, ws-broadcast-on-mutation, reconnecting-ws-client, route-factory-with-di]

key-files:
  created:
    - packages/server/package.json
    - packages/server/tsconfig.json
    - packages/server/src/index.ts
    - packages/server/src/app.ts
    - packages/server/src/lib/context.ts
    - packages/server/src/routes/presentations.ts
    - packages/server/src/routes/slides.ts
    - packages/server/src/routes/generation.ts
    - packages/server/src/routes/index.ts
    - packages/server/src/ws/index.ts
    - packages/server/src/ws/client.ts
    - packages/server/src/__tests__/api.test.ts
    - packages/server/src/__tests__/ws.test.ts
    - packages/server/src/__tests__/reconnect.test.ts
  modified: []

key-decisions:
  - "Route factories accept (db, storage, broadcast) args -- same DI pattern as CLI and MCP"
  - "Search route registered BEFORE /:id to prevent 'search' matching as id param"
  - "Slide delete captures presentationId before deletion for manifest regeneration"
  - "Backoff pure functions (calculateBackoffDelay, shouldReload) exported separately for testability"
  - "RECONNECTING_WS_SCRIPT exported as string constant for injection into HTML pages"

patterns-established:
  - "Route factory pattern: presentationRoutes(db, storage, broadcast) returns Hono instance"
  - "WebSocket broadcast after mutations: broadcast(event, data) in route handlers"
  - "App factory pattern: createApp(db, storage) returns { app, injectWebSocket, broadcast }"

requirements-completed: [LIVE-01, LIVE-02, API-01]

# Metrics
duration: 5min
completed: 2026-03-14
---

# Phase 3 Plan 2: @tedify/server HTTP API + WebSocket Live Reload Summary

**Hono HTTP API with 15 REST endpoints, WebSocket broadcast on mutations, and browser reconnection client with exponential backoff**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-14T02:38:01Z
- **Completed:** 2026-03-14T02:43:47Z
- **Tasks:** 2
- **Files modified:** 14

## Accomplishments
- Complete @tedify/server package: 9 presentation routes (CRUD + search + listSlides + reorder), 5 slide routes (CRUD + duplicate), 1 generation route, 1 health check
- WebSocket live reload with broadcast on all mutations (structural ops also auto-regenerate manifest)
- Browser reconnection client with exponential backoff (1s-30s) + jitter, exported as both function and injectable script string
- 37 new tests (19 API integration, 7 WebSocket/broadcast, 11 reconnection backoff); full suite 150 tests passing

## Task Commits

Each task was committed atomically:

1. **Task 1: Scaffold @tedify/server and implement HTTP API routes with WebSocket broadcast** - `a19a18f` (feat)
2. **Task 2: Test HTTP API endpoints, WebSocket broadcast, and reconnection logic** - `8f4ec98` (test)

## Files Created/Modified
- `packages/server/package.json` - ESM package with Hono, @hono/node-server, @hono/node-ws deps
- `packages/server/tsconfig.json` - Extends tsconfig.base.json
- `packages/server/src/index.ts` - Entry point: serve Hono app on PORT (default 3100)
- `packages/server/src/app.ts` - Hono app factory with CORS, routes, WebSocket, health check
- `packages/server/src/lib/context.ts` - Lazy-init PGLite + LocalFS context singleton
- `packages/server/src/routes/presentations.ts` - 9 presentation routes (7 CRUD + listSlides + reorder)
- `packages/server/src/routes/slides.ts` - 5 slide routes (CRUD + duplicate)
- `packages/server/src/routes/generation.ts` - 1 manifest generation route
- `packages/server/src/routes/index.ts` - Barrel re-export of route modules
- `packages/server/src/ws/index.ts` - WebSocket setup with broadcast function
- `packages/server/src/ws/client.ts` - Browser reconnecting WebSocket client + RECONNECTING_WS_SCRIPT
- `packages/server/src/__tests__/api.test.ts` - 19 HTTP API integration tests
- `packages/server/src/__tests__/ws.test.ts` - 7 WebSocket broadcast and script tests
- `packages/server/src/__tests__/reconnect.test.ts` - 11 backoff and event matching tests

## Decisions Made
- Route factories accept (db, storage, broadcast) as args -- consistent DI pattern across CLI, MCP, and server packages
- Search route `/search` registered before `/:id` to prevent route parameter collision
- Slide delete captures presentationId before deletion (same pattern as CLI, documented decision from 02-02)
- Extracted calculateBackoffDelay and shouldReload as pure exported functions for unit testability
- RECONNECTING_WS_SCRIPT is a string constant (not a file serve) for flexible injection

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phase 3 is now fully complete: MCP server (03-01) + HTTP API + WebSocket (03-02) both done
- All @tedify/core operations accessible via 3 interfaces: CLI, MCP tools, HTTP API
- WebSocket broadcast ready for Phase 6 dashboard UI live updates
- Ready to proceed to Phase 4 (Template System & Component Registry)

## Self-Check: PASSED

- All 14 files verified present
- Commit a19a18f (task 1) verified in git log
- Commit 8f4ec98 (task 2) verified in git log
- Full test suite: 150/150 passing across 15 files

---
*Phase: 03-mcp-server-live-reload*
*Completed: 2026-03-14*
