---
phase: 02-generation-pipeline-cli
plan: 03
subsystem: cli
tags: [slidev, commander, vite, dev-server]

# Dependency graph
requires:
  - phase: 02-generation-pipeline-cli (plan 01)
    provides: generateManifest function for slides.md generation
  - phase: 02-generation-pipeline-cli (plan 02)
    provides: CLI scaffold with getContext, formatOutput, formatError, Commander.js program
provides:
  - tedify serve <id> command launching Slidev dev server
  - Manifest pre-generation before serve (ensures slides.md is current)
  - --port and --open CLI flags for dev server configuration
affects: [phase-03-mcp-server, phase-07-cloud-deployment]

# Tech tracking
tech-stack:
  added: ["@slidev/cli programmatic API (createServer, resolveOptions)"]
  patterns: ["top-level action command (not noun-verb) for serve", "dynamic import of @slidev/cli for lazy loading"]

key-files:
  created:
    - packages/cli/src/commands/serve.ts
    - packages/cli/src/__tests__/serve.test.ts
  modified:
    - packages/cli/src/index.ts

key-decisions:
  - "Serve is a top-level command (tedify serve), not noun-verb (tedify presentation serve) -- it's an action, not a CRUD operation"
  - "Dynamic import of @slidev/cli via await import() for lazy loading -- avoids loading heavy Slidev deps for non-serve commands"
  - "Test uses valid UUID format for nonexistent ID test -- PGLite rejects non-UUID strings for uuid columns"

patterns-established:
  - "Top-level action commands: Commands that are verbs (serve, build, export) register directly on program, not under noun groups"
  - "Dynamic import for heavy dependencies: Use await import() for optional/heavy deps to keep CLI startup fast"

requirements-completed: [PRES-08]

# Metrics
duration: 2min
completed: 2026-03-14
---

# Phase 2 Plan 3: Serve Command Summary

**`tedify serve <id>` command using Slidev's programmatic API (createServer + resolveOptions) with manifest pre-generation, --port, and --open flags**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-14T02:04:41Z
- **Completed:** 2026-03-14T02:06:37Z
- **Tasks:** 1
- **Files modified:** 3

## Accomplishments
- `tedify serve <id>` command launches Slidev dev server for any presentation
- Manifest pre-generation ensures slides.md is always current before serving
- --port (default 3030) and --open flags for server configuration
- Graceful SIGINT/SIGTERM shutdown handling
- 6 tests covering: manifest generation, error handling, port/open flags, help output

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement tedify serve command with Slidev programmatic API** - `fd0a5d2` (feat)

## Files Created/Modified
- `packages/cli/src/commands/serve.ts` - Serve command with Slidev createServer + resolveOptions integration
- `packages/cli/src/__tests__/serve.test.ts` - 6 tests mocking @slidev/cli, using real PGLite + temp storage
- `packages/cli/src/index.ts` - Added createServeCommand import and program.addCommand registration

## Decisions Made
- Serve is a top-level command (`tedify serve`), not noun-verb (`tedify presentation serve`) -- it's an action verb, consistent with how CLI tools handle server commands
- Dynamic `await import('@slidev/cli')` inside the action handler instead of top-level import -- keeps CLI startup fast for non-serve commands since @slidev/cli pulls in Vite, Vue, and many heavy dependencies
- Test uses valid UUID format (`00000000-...`) for nonexistent ID testing because PGLite rejects non-UUID strings at the query level before getPresentation can return null

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed non-existent ID test to use valid UUID format**
- **Found during:** Task 1 (test verification)
- **Issue:** Test used `nonexistent-id` string which PGLite rejected as invalid UUID before reaching the "Presentation not found" check
- **Fix:** Changed to valid UUID format `00000000-0000-0000-0000-000000000000` that passes query validation but doesn't exist
- **Files modified:** packages/cli/src/__tests__/serve.test.ts
- **Verification:** All 89 tests pass
- **Committed in:** fd0a5d2 (part of task commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Test correctness fix, no scope change.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 2 complete: all 3 plans executed (generation pipeline, CLI, serve)
- All 14 CLI commands + serve command working with test coverage (89 tests total)
- Ready for Phase 3: MCP server can use @tedify/core operations directly, serve command pattern shows Slidev integration approach

## Self-Check: PASSED

- [x] packages/cli/src/commands/serve.ts exists
- [x] packages/cli/src/__tests__/serve.test.ts exists
- [x] .planning/phases/02-generation-pipeline-cli/02-03-SUMMARY.md exists
- [x] Commit fd0a5d2 exists in git log

---
*Phase: 02-generation-pipeline-cli*
*Completed: 2026-03-14*
