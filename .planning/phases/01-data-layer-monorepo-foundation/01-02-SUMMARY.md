---
phase: 01-data-layer-monorepo-foundation
plan: 02
subsystem: database
tags: [drizzle-orm, pglite, pgTable, storage-adapter, local-fs, vitest, tdd]

# Dependency graph
requires:
  - phase: 01-data-layer-monorepo-foundation
    plan: 01
    provides: "pnpm monorepo, @tedify/core skeleton, Vitest, Drizzle Kit config"
provides:
  - "5 Drizzle pgTable definitions (presentations, slides, templates, components, assets)"
  - "PGLite connection factory for local mode"
  - "StorageAdapter interface with 7 methods"
  - "LocalFSAdapter implementation for filesystem storage"
  - "Canonical /@tedify-assets/ URL scheme with filesystem resolution"
  - "In-memory PGLite test helper with pushSchema + SQL fallback"
  - "TypeScript types for CRUD operation inputs/outputs"
affects: [01-03-PLAN, 02-01-PLAN, 02-02-PLAN, 03-01-PLAN, 04-01-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [column-helper-functions, storage-adapter-interface, test-db-helper, asset-url-scheme]

key-files:
  created:
    - packages/core/src/db/schema.ts
    - packages/core/src/db/connection.ts
    - packages/core/src/db/migrate.ts
    - packages/core/src/types.ts
    - packages/core/src/storage/adapter.ts
    - packages/core/src/storage/local-fs.ts
    - packages/core/src/__tests__/helpers/setup-db.ts
    - packages/core/src/db/__tests__/schema.test.ts
    - packages/core/src/storage/__tests__/adapter.test.ts
  modified:
    - packages/core/src/index.ts

key-decisions:
  - "pushSchema from drizzle-kit/api works correctly for test DB setup; raw SQL fallback included for resilience"
  - "Column helpers are functions (not constants) to avoid shared Drizzle column references across tables"

patterns-established:
  - "Column helper functions: const id = () => uuid('id').primaryKey().defaultRandom() prevents shared references"
  - "Test DB pattern: createTestDb() returns { db, client, cleanup } for isolated in-memory PGLite tests"
  - "StorageAdapter pattern: all file I/O goes through interface, never raw fs in operations code"
  - "Asset URL scheme: /@tedify-assets/<presId>/<file> resolved by adapter to storage-specific paths"

requirements-completed: [DEPL-01, ASSET-01]

# Metrics
duration: 3min
completed: 2026-03-14
---

# Phase 1 Plan 02: Schema, Storage, and Test Infrastructure Summary

**5-table Drizzle schema with PGLite connection factory, StorageAdapter interface with LocalFS implementation, and in-memory test helper -- 20 tests passing**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-14T01:03:49Z
- **Completed:** 2026-03-14T01:07:43Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments
- Defined all 5 Drizzle pgTable schemas with UUID PKs, timestamps, cascade deletes, and column helper functions
- Built PGLite connection factory for local mode with directory auto-creation
- Created StorageAdapter interface (7 methods) with full LocalFS implementation
- Implemented canonical /@tedify-assets/ URL scheme with filesystem path resolution
- Established test infrastructure with in-memory PGLite helper (pushSchema + SQL fallback)
- All 20 tests passing (5 schema + 15 storage)

## Task Commits

Each task was committed atomically:

1. **Task 1: Drizzle schema, connection factory, types, and test helper** - `ff03818` (feat)
2. **Task 2: StorageAdapter interface and LocalFS implementation** - `35268e8` (feat)

## Files Created/Modified
- `packages/core/src/db/schema.ts` - All 5 pgTable definitions with column helper functions
- `packages/core/src/db/connection.ts` - Database connection factory (local PGLite, cloud placeholder)
- `packages/core/src/db/migrate.ts` - Runtime migration script for tsx execution
- `packages/core/src/types.ts` - TypeScript types for CRUD inputs/outputs (6 types)
- `packages/core/src/storage/adapter.ts` - StorageAdapter interface + ASSET_URL_PREFIX constant
- `packages/core/src/storage/local-fs.ts` - LocalFSAdapter with all 7 methods
- `packages/core/src/__tests__/helpers/setup-db.ts` - In-memory PGLite test helper
- `packages/core/src/db/__tests__/schema.test.ts` - 5 schema tests (create, insert, cascade delete)
- `packages/core/src/storage/__tests__/adapter.test.ts` - 15 storage tests (all methods + edge cases)
- `packages/core/src/index.ts` - Updated barrel exports for schema, types, connection, and storage

## Decisions Made
- Used column helper functions (not constants) to prevent Drizzle from sharing internal column state across tables. This follows Pitfall 1 from the research document.
- pushSchema from drizzle-kit/api works correctly in the test environment. Included a raw SQL fallback in the test helper in case the API changes in future drizzle-kit versions.
- Asset URL resolution strips the ASSET_URL_PREFIX and presId, then maps the remainder into the `assets/` subdirectory within the presentation directory.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Schema and storage layer ready for Plan 01-03 (Presentation CRUD and Slide CRUD operations)
- Test helper ready for operation tests -- createTestDb() provides isolated in-memory databases
- All exports available from @tedify/core barrel for downstream consumers
- No blockers

## Self-Check: PASSED

All 10 created/modified files verified present. Both task commits (ff03818, 35268e8) verified in git log.

---
*Phase: 01-data-layer-monorepo-foundation*
*Completed: 2026-03-14*
