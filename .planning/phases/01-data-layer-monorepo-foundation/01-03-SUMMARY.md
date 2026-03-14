---
phase: 01-data-layer-monorepo-foundation
plan: 03
subsystem: database
tags: [drizzle-orm, pglite, crud-operations, storage-adapter, vitest, tdd, dependency-injection]

# Dependency graph
requires:
  - phase: 01-data-layer-monorepo-foundation
    plan: 02
    provides: "Drizzle schema, PGLite connection, StorageAdapter, test infrastructure"
provides:
  - "7 presentation CRUD operations (create, list, get, update, search, archive, delete)"
  - "7 slide CRUD operations (create, get, update, delete, reorder, duplicate, list)"
  - "Full integration test proving DB + storage work together end-to-end"
  - "All 14 operations exported from @tedify/core barrel"
affects: [02-01-PLAN, 02-02-PLAN, 03-01-PLAN, 03-03-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [dependency-injection-db-storage, uuid-stable-filenames, position-gap-closing, slug-based-directory-paths]

key-files:
  created:
    - packages/core/src/operations/presentations.ts
    - packages/core/src/operations/slides.ts
    - packages/core/src/operations/__tests__/presentations.test.ts
    - packages/core/src/operations/__tests__/slides.test.ts
    - packages/core/src/__tests__/integration.test.ts
  modified:
    - packages/core/src/index.ts

key-decisions:
  - "All operations use dependency injection (db + storage as args) -- no globals, enables isolated testing"
  - "Slide filenames use UUID prefix (8-char) for stability across reorders -- positions change but files don't"
  - "createPresentation uses insert-then-update pattern to get UUID before building directoryPath"

patterns-established:
  - "DI pattern: every operation takes (db, storage, ...) as first args, never imports global singletons"
  - "UUID-based filenames: slides/{8-char-uuid}.md avoids renames on reorder"
  - "Position gap closing: deleteSlide decrements all positions above deleted slide"
  - "Slug-based dirs: presentation directoryPath is slugified-title-{8-char-uuid}"

requirements-completed: [PRES-01, PRES-02, PRES-03, PRES-04, PRES-05, PRES-06, PRES-07, SLIDE-01, SLIDE-02, SLIDE-03, SLIDE-04, SLIDE-05, SLIDE-06]

# Metrics
duration: 4min
completed: 2026-03-14
---

# Phase 1 Plan 03: Presentation and Slide CRUD Operations Summary

**14 dependency-injected CRUD operations (7 presentation + 7 slide) with 60 passing tests including full lifecycle integration test**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-14T01:10:43Z
- **Completed:** 2026-03-14T01:15:40Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Implemented all 7 presentation operations: create (with auto-slugified directoryPath), list (with slide count, excludes archived), get (with slide count), update (partial fields), search (case-insensitive ilike), archive (soft-delete), delete (cascade + storage cleanup)
- Implemented all 7 slide operations: create (writes .md to storage, auto-position or insert), get (reads content from storage), update (content + metadata), delete (removes file, closes position gaps), reorder (validates IDs, updates positions), duplicate (copies content, shifts subsequent), list (ordered by position)
- Full integration test proves complete lifecycle: create presentation, add 3 slides, verify files, reorder, duplicate, delete, verify positions and file cleanup
- All 60 tests passing across 5 test files (schema + storage + presentations + slides + integration)

## Task Commits

Each task was committed atomically:

1. **Task 1: Presentation CRUD operations** - `acbdb69` (feat)
2. **Task 2: Slide CRUD operations + integration test** - `980ea4e` (feat)

_TDD commits (failing tests): `4367928` (presentations), `4801893` (slides + integration)_

## Files Created/Modified
- `packages/core/src/operations/presentations.ts` - All 7 presentation CRUD operations with slugify helper
- `packages/core/src/operations/slides.ts` - All 7 slide CRUD operations with UUID-based filenames
- `packages/core/src/operations/__tests__/presentations.test.ts` - 22 tests covering all presentation operations
- `packages/core/src/operations/__tests__/slides.test.ts` - 17 tests covering all slide operations
- `packages/core/src/__tests__/integration.test.ts` - Full lifecycle integration test (1 test, ~50 assertions)
- `packages/core/src/index.ts` - Updated barrel with all 14 operation exports

## Decisions Made
- All operations use dependency injection (db + storage as first two args) rather than global state. This makes testing trivial with in-memory PGLite and temp-dir storage.
- Slide filenames use 8-character UUID prefix (`{uuid-prefix}.md`) instead of position-based naming (`slide-1.md`). This avoids file renames on reorder -- only DB positions change.
- createPresentation uses an insert-then-update pattern: inserts with a placeholder directoryPath to get the auto-generated UUID, then updates with the real slug+uuid path. This avoids generating UUIDs client-side.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed test import path for schema**
- **Found during:** Task 1 (Presentation tests)
- **Issue:** Test had `../../../db/schema` but correct relative path from `operations/__tests__/` is `../../db/schema`
- **Fix:** Corrected the import path
- **Files modified:** packages/core/src/operations/__tests__/presentations.test.ts
- **Verification:** All 22 presentation tests pass
- **Committed in:** acbdb69 (part of Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Trivial import path fix. No scope creep.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All 14 CRUD operations exported from @tedify/core, ready for CLI (Phase 2) and MCP (Phase 3) wrappers
- Phase 1 complete: all success criteria met (monorepo, schema, CRUD, storage, per-slide files, asset URLs, Slidev pinned)
- Test infrastructure proven at all levels: unit (schema, storage), operation (presentation, slide), integration (full lifecycle)
- No blockers for Phase 2

## Self-Check: PASSED

All 6 created/modified files verified present. All 4 task commits (4367928, acbdb69, 4801893, 980ea4e) verified in git log.

---
*Phase: 01-data-layer-monorepo-foundation*
*Completed: 2026-03-14*
