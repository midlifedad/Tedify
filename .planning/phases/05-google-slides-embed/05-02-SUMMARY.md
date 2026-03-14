---
phase: 05-google-slides-embed
plan: 02
subsystem: api
tags: [google-slides, embed, cli, mcp, http, hono, commander, zod]

# Dependency graph
requires:
  - phase: 05-google-slides-embed
    provides: "createEmbedSlide, parseGoogleSlidesUrl, buildEmbedUrl from @tedify/core (Plan 01)"
  - phase: 02-generation-pipeline-cli
    provides: "CLI command registration pattern, Commander.js noun-verb structure"
  - phase: 03-mcp-server-live-reload
    provides: "MCP tool registration pattern, HTTP route factory pattern, WebSocket broadcast"
provides:
  - "CLI: tedify embed create --presentation <id> --url <url> [--title] [--position]"
  - "MCP: create_embed_slide tool with Zod-validated input and publicly-shared warning"
  - "HTTP: POST /api/embeds with 201 response, 400 on invalid URL, WebSocket broadcast"
  - "All three interfaces auto-regenerate manifest after embed creation"
affects: [phase-06-dashboard-ui]

# Tech tracking
tech-stack:
  added: []
  patterns: ["Embed interfaces follow same patterns as slide/template/component interfaces", "MCP embed tool catches errors and returns errorContent (does not throw)"]

key-files:
  created:
    - "packages/cli/src/commands/embed.ts"
    - "packages/mcp/src/tools/embed.ts"
    - "packages/server/src/routes/embeds.ts"
  modified:
    - "packages/cli/src/index.ts"
    - "packages/mcp/src/tools/index.ts"
    - "packages/mcp/src/server.ts"
    - "packages/server/src/routes/index.ts"
    - "packages/server/src/app.ts"
    - "packages/cli/src/__tests__/commands.test.ts"
    - "packages/mcp/src/__tests__/registration.test.ts"
    - "packages/server/src/__tests__/api.test.ts"

key-decisions:
  - "CLI embed command follows same noun-verb pattern as slide/template/component commands"
  - "MCP create_embed_slide description warns about publicly-shared requirement"
  - "HTTP embed route returns 400 (not 500) for invalid URLs since URL parse errors are client errors"

patterns-established:
  - "Embed interfaces mirror existing slide/template/component patterns across CLI, MCP, and HTTP layers"

requirements-completed: [GSLD-01, GSLD-02, GSLD-03, GSLD-04]

# Metrics
duration: 4min
completed: 2026-03-14
---

# Phase 5 Plan 02: Interface Wiring Summary

**CLI embed command, MCP create_embed_slide tool, and HTTP POST /api/embeds route -- all three interfaces wired to createEmbedSlide with manifest auto-regeneration**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-14T03:57:32Z
- **Completed:** 2026-03-14T04:01:54Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- CLI: `tedify embed create` command with --presentation, --url, --title, --position options and --json envelope output
- MCP: `create_embed_slide` tool registered with Zod validation, publicly-shared URL warning, and error-safe handler
- HTTP: `POST /api/embeds` route returning 201 on success, 400 on invalid URL, with WebSocket broadcast
- All three interfaces auto-regenerate manifest and produce identical slide data (slideType='embed', embedSource JSON)
- MCP tool count updated from 15 to 16 with full registration test coverage
- Total test count: 273 (264 existing + 9 new interface tests)

## Task Commits

Each task was committed atomically:

1. **Task 1 (RED): Failing tests for CLI embed command** - `cae4343` (test)
2. **Task 1 (GREEN): CLI embed command + MCP create_embed_slide tool** - `ab8f0a6` (feat)
3. **Task 2 (RED): Failing tests for HTTP embed route** - `8b7acc0` (test)
4. **Task 2 (GREEN): HTTP POST /api/embeds route** - `9fb8b80` (feat)

_Both tasks used TDD: RED (failing tests) then GREEN (implementation passing tests)_

## Files Created/Modified
- `packages/cli/src/commands/embed.ts` - CLI embed command with create subcommand (44 lines)
- `packages/cli/src/index.ts` - Added createEmbedCommand registration
- `packages/mcp/src/tools/embed.ts` - MCP create_embed_slide tool with Zod schema and error handling (65 lines)
- `packages/mcp/src/tools/index.ts` - Added registerEmbedTools barrel export
- `packages/mcp/src/server.ts` - Added registerEmbedTools call
- `packages/server/src/routes/embeds.ts` - HTTP POST /api/embeds route with 201/400 responses (42 lines)
- `packages/server/src/routes/index.ts` - Added embedRoutes barrel export
- `packages/server/src/app.ts` - Mounted /api/embeds route
- `packages/cli/src/__tests__/commands.test.ts` - Added 4 embed CLI tests + updated noun-verb pattern test
- `packages/mcp/src/__tests__/registration.test.ts` - Updated tool count 15->16, added registerEmbedTools test
- `packages/server/src/__tests__/api.test.ts` - Added 4 embed HTTP API tests

## Decisions Made
- CLI embed command follows the same noun-verb pattern (tedify embed create) as slide/template/component commands -- consistency over novelty
- MCP tool description explicitly warns about publicly-shared requirement -- agents need to know this before calling
- HTTP embed route returns 400 (not 500) for invalid URLs -- URL parse errors are client mistakes, not server errors

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Updated MCP registration tests for new tool count**
- **Found during:** Task 1 (GREEN phase)
- **Issue:** Existing MCP registration tests hardcoded 15 tools and expected tool name set, now 16
- **Fix:** Updated tool count assertion 15->16, added create_embed_slide to expected set, added registerEmbedTools independent test
- **Files modified:** packages/mcp/src/__tests__/registration.test.ts
- **Verification:** All 273 tests pass
- **Committed in:** ab8f0a6 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Expected test update for adding a new tool. No scope creep.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phase 5 (Google Slides Embed) is fully complete: core operations (Plan 01) + all interfaces (Plan 02)
- All embed functionality exposed via CLI, MCP, and HTTP API
- Dashboard UI (Phase 6) can now call POST /api/embeds and render embed badges using slideType/embedSource data
- 273 tests passing with zero regressions

---
*Phase: 05-google-slides-embed*
*Completed: 2026-03-14*
