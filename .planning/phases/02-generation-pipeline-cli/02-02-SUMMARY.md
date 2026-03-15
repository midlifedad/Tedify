---
phase: 02-generation-pipeline-cli
plan: 02
subsystem: cli
tags: [commander, cli, presentation-crud, slide-crud, json-envelope, picocolors]

# Dependency graph
requires:
  - phase: 01-data-layer
    provides: "Database schema, CRUD operations, StorageAdapter, LocalFSAdapter"
  - phase: 02-generation-pipeline-cli (plan 01)
    provides: "generateManifest function for manifest auto-regeneration"
provides:
  - "@tedify/cli package with 14 noun-verb CRUD commands"
  - "JSON envelope output (--json flag) for programmatic consumption"
  - "Lazy-init DB+storage context singleton with env var override"
  - "Auto-regeneration of slides.md manifest on structural slide changes"
affects: [02-generation-pipeline-cli, 03-mcp-server, 04-component-system]

# Tech tracking
tech-stack:
  added: [commander@14, picocolors@1]
  patterns: [noun-verb-cli, json-envelope, context-singleton, auto-regeneration]

key-files:
  created:
    - packages/cli/package.json
    - packages/cli/tsconfig.json
    - packages/cli/src/bin.ts
    - packages/cli/src/index.ts
    - packages/cli/src/lib/context.ts
    - packages/cli/src/lib/output.ts
    - packages/cli/src/commands/presentation.ts
    - packages/cli/src/commands/slide.ts
    - packages/cli/src/__tests__/output.test.ts
    - packages/cli/src/__tests__/commands.test.ts
  modified:
    - vitest.config.ts

key-decisions:
  - "setContext() injection pattern for tests avoids drizzle-kit/api CJS compatibility issues in Vite"
  - "Vite alias resolves @tedify/core to source TypeScript (no build needed for dev/test)"
  - "Slide delete captures presentationId before deletion to enable manifest regeneration"

patterns-established:
  - "Noun-verb CLI: tedify <noun> <verb> with modular .addCommand() registration"
  - "JSON envelope: { ok: boolean, data?, error? } via --json global flag"
  - "Context singleton: getContext() lazy-init, setContext() for test injection, resetContext() for cleanup"
  - "Auto-regeneration: structural slide ops call generateManifest; content-only updates do not"

requirements-completed: [CLI-01, CLI-02]

# Metrics
duration: 11min
completed: 2026-03-14
---

# Phase 2 Plan 02: CLI Package Summary

**Commander.js CLI with 14 noun-verb commands (7 presentation + 7 slide), --json envelope output, and auto-regeneration of slides.md manifest on structural slide changes**

## Performance

- **Duration:** 11 min
- **Started:** 2026-03-14T01:49:17Z
- **Completed:** 2026-03-14T02:00:32Z
- **Tasks:** 2
- **Files created:** 10
- **Files modified:** 1

## Accomplishments
- Full @tedify/cli package with Commander.js and picocolors
- All 14 CRUD commands following noun-verb pattern (tedify presentation create, tedify slide list, etc.)
- --json flag outputs structured { ok, data, error } envelope to stdout on all commands
- Structural slide operations (create, delete, reorder, duplicate) auto-regenerate the slides.md manifest
- Content-only slide updates do NOT regenerate manifest (per GEN-02)
- 15 new tests (7 output unit + 8 integration), 83 total tests passing

## Task Commits

Each task was committed atomically:

1. **Task 1: Scaffold @tedify/cli package with context, output, and presentation commands** - `d5d0318` (feat)
2. **Task 2: Add slide commands with auto-regeneration and CLI integration tests** - `44017d3` (feat)

## Files Created/Modified
- `packages/cli/package.json` - Package definition with commander, picocolors deps
- `packages/cli/tsconfig.json` - TypeScript config extending base
- `packages/cli/src/bin.ts` - Entry point with tsx shebang
- `packages/cli/src/index.ts` - Commander program with modular command registration
- `packages/cli/src/lib/context.ts` - Lazy-init DB+storage singleton with setContext/resetContext
- `packages/cli/src/lib/output.ts` - JSON envelope and human-readable output formatters
- `packages/cli/src/commands/presentation.ts` - 7 presentation subcommands
- `packages/cli/src/commands/slide.ts` - 7 slide subcommands with auto-regeneration
- `packages/cli/src/__tests__/output.test.ts` - Output formatter unit tests (7 tests)
- `packages/cli/src/__tests__/commands.test.ts` - Integration tests with real PGLite (8 tests)
- `vitest.config.ts` - Added @tedify/core alias for cross-package test resolution

## Decisions Made
- **setContext() for test injection:** drizzle-kit/api uses CJS require('fs') internally which fails under Vite's ESM transform. Tests inject a pre-built context via setContext() using the existing createTestDb helper from core. Production CLI will use the standard initContext() path.
- **Vite alias for @tedify/core:** Added resolve.alias in vitest.config.ts to map @tedify/core to its source TypeScript entry. This avoids needing a build step for cross-package imports during development and testing.
- **Slide delete pre-fetches presentationId:** The delete command calls getSlide() before deleteSlide() to capture the presentationId needed for manifest regeneration after deletion.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed @tedify/core resolution in Vite/Vitest**
- **Found during:** Task 2
- **Issue:** Vite could not resolve `@tedify/core` package exports because the `@tedify/source` custom condition is nested inside the `import` condition in package.json exports map, and the `default` fallback points to non-existent `./dist/index.js`
- **Fix:** Added resolve.alias in vitest.config.ts to directly map @tedify/core to its source entry point
- **Files modified:** vitest.config.ts
- **Verification:** All 83 tests pass
- **Committed in:** 44017d3 (Task 2 commit)

**2. [Rule 3 - Blocking] Fixed drizzle-kit/api CJS incompatibility in context.ts**
- **Found during:** Task 2
- **Issue:** drizzle-kit/api uses `require('fs')` internally which fails under Vite's ESM transform with "Dynamic require of fs is not supported"
- **Fix:** Added setContext() injection to context.ts. Integration tests use createTestDb helper from core (which handles schema push at import time) and inject via setContext(). Production CLI still attempts pushSchema with a try/catch fallback.
- **Files modified:** packages/cli/src/lib/context.ts, packages/cli/src/__tests__/commands.test.ts
- **Verification:** All 83 tests pass
- **Committed in:** 44017d3 (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both fixes necessary to enable cross-package testing. No scope creep. Production behavior unchanged.

## Issues Encountered
None beyond the auto-fixed blocking issues above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- CLI package ready for Phase 2 Plan 03 (tedify serve command for Slidev dev server orchestration)
- Modular command registration (.addCommand) enables Phase 3 MCP and Phase 4/5 to extend without merge conflicts
- All 83 tests pass across core + CLI packages

## Self-Check: PASSED

- All 11 files verified present
- Commit d5d0318 (Task 1) verified
- Commit 44017d3 (Task 2) verified
- 83/83 tests passing

---
*Phase: 02-generation-pipeline-cli*
*Completed: 2026-03-14*
