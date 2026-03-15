---
phase: 03-mcp-server-live-reload
plan: 01
subsystem: mcp
tags: [mcp, stdio, model-context-protocol, zod, tool-registration]

# Dependency graph
requires:
  - phase: 01-data-layer
    provides: "Database schema, operations, storage adapter, generation pipeline"
  - phase: 02-generation-pipeline-cli
    provides: "Core operations API (create/list/get/update/delete), generateManifest, CLI context pattern"
provides:
  - "@tedify/mcp package with 10 AI-callable tools over stdio transport"
  - "Modular tool registration pattern for Phase 4/5 extensibility"
  - "Context singleton (PGLite + LocalFSAdapter) for MCP process isolation"
affects: [03-02-live-reload, 04-component-library, 05-inspira-ui]

# Tech tracking
tech-stack:
  added: ["@modelcontextprotocol/sdk@1.27.1", "zod@3.25"]
  patterns: ["server.registerTool() with Zod inputSchema", "modular registerXTools(server, db, storage) pattern", "stdout-to-stderr redirect for JSON-RPC safety"]

key-files:
  created:
    - packages/mcp/package.json
    - packages/mcp/tsconfig.json
    - packages/mcp/src/index.ts
    - packages/mcp/src/server.ts
    - packages/mcp/src/lib/context.ts
    - packages/mcp/src/tools/index.ts
    - packages/mcp/src/tools/presentation.ts
    - packages/mcp/src/tools/slide.ts
    - packages/mcp/src/tools/generation.ts
    - packages/mcp/src/__tests__/tools.test.ts
    - packages/mcp/src/__tests__/stdio.test.ts
    - packages/mcp/src/__tests__/registration.test.ts
  modified: []

key-decisions:
  - "Used registerTool() (not deprecated tool()) for MCP SDK 1.27 best practice"
  - "Duplicated context.ts from CLI intentionally -- MCP runs as separate process, no shared state"
  - "delete_slide captures presentationId before deletion to enable manifest regeneration"

patterns-established:
  - "registerXTools(server, db, storage): modular tool registration -- Phase 4/5 adds new file + call in server.ts"
  - "jsonContent() / errorContent() helpers for consistent MCP response format"
  - "callTool() test helper accesses _registeredTools for direct handler testing without transport"

requirements-completed: [MCP-01, MCP-04]

# Metrics
duration: 5min
completed: 2026-03-14
---

# Phase 3 Plan 01: MCP Server Summary

**10-tool MCP server over stdio with modular Zod-validated tool registration, auto-manifest regeneration, and 24 new tests**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-14T02:37:55Z
- **Completed:** 2026-03-14T02:42:59Z
- **Tasks:** 2 (Task 2 was TDD: RED -> GREEN)
- **Files modified:** 12

## Accomplishments
- @tedify/mcp package fully scaffolded with ESM, workspace deps, and MCP SDK 1.27
- 10 AI-callable tools registered: 5 presentation + 4 slide + 1 generation
- Structural slide mutations (create, delete) auto-regenerate manifest
- Stdout-to-stderr redirect prevents JSON-RPC corruption (line 1 of entry point)
- 24 new tests pass (14 tool handler, 3 stdio redirect, 7 registration verification)

## Task Commits

Each task was committed atomically:

1. **Task 1: Scaffold @tedify/mcp package** - `7afc4cc` (feat)
2. **Task 2 RED: Failing tests for tools/stdio/registration** - `8dc45b8` (test)
3. **Task 2 GREEN: Implement 10 MCP tools** - `872977a` (feat)

## Files Created/Modified
- `packages/mcp/package.json` - ESM package with MCP SDK + Zod + @tedify/core deps
- `packages/mcp/tsconfig.json` - TypeScript config extending base
- `packages/mcp/src/index.ts` - Entry point with stdout redirect + stdio transport
- `packages/mcp/src/server.ts` - McpServer factory with modular tool registration
- `packages/mcp/src/lib/context.ts` - Lazy-init PGLite + LocalFSAdapter singleton
- `packages/mcp/src/tools/index.ts` - Barrel re-export for all registration functions
- `packages/mcp/src/tools/presentation.ts` - 5 presentation tools with Zod schemas
- `packages/mcp/src/tools/slide.ts` - 4 slide tools with auto-manifest regeneration
- `packages/mcp/src/tools/generation.ts` - 1 generation tool (generate_manifest)
- `packages/mcp/src/__tests__/tools.test.ts` - 14 tests for all tool handlers
- `packages/mcp/src/__tests__/stdio.test.ts` - 3 tests for stdout redirect verification
- `packages/mcp/src/__tests__/registration.test.ts` - 7 tests for modular registration

## Decisions Made
- Used `registerTool()` (not deprecated `tool()`) for MCP SDK 1.27 best practice
- Context singleton duplicated from CLI intentionally -- MCP is a separate process
- delete_slide captures presentationId before deletion for manifest regeneration (same pattern as CLI)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- MCP server is ready for live reload integration (Plan 03-02)
- Modular tool registration pattern ready for Phase 4/5 tool extensions
- Full test coverage provides regression safety for future tool additions

## Self-Check: PASSED

- All 13 created files exist on disk
- All 3 task commits verified in git log (7afc4cc, 8dc45b8, 872977a)

---
*Phase: 03-mcp-server-live-reload*
*Completed: 2026-03-14*
