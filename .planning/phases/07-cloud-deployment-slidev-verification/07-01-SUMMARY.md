---
phase: 07-cloud-deployment-slidev-verification
plan: 01
subsystem: infra
tags: [s3, cloudflare-r2, postgres, drizzle-orm, csp, hono, cloud-mode]

# Dependency graph
requires:
  - phase: 01-data-layer
    provides: StorageAdapter interface, createDatabase factory, LocalFSAdapter
  - phase: 03-mcp-server-live-reload
    provides: Hono app factory with middleware pipeline
provides:
  - S3Adapter class implementing StorageAdapter for Cloudflare R2
  - Dual-mode createDatabase() factory (PGLite local + postgres.js cloud)
  - Cloud-mode context detection via TEDIFY_MODE env var
  - CSP headers with Google Slides embed support
  - Dual-mode migration script
affects: [07-02, 07-03, deployment, cloud-hosting]

# Tech tracking
tech-stack:
  added: [postgres (^3.4.0), "@aws-sdk/client-s3 (^3.700.0)", hono/secure-headers]
  patterns: [dual-mode adapter factory, env-var mode detection, vi.mock hoisting workaround via dynamic import]

key-files:
  created:
    - packages/core/src/storage/s3.ts
    - packages/core/src/storage/__tests__/s3-adapter.test.ts
    - packages/core/src/db/__tests__/cloud-connection.test.ts
    - packages/server/src/__tests__/cloud-context.test.ts
  modified:
    - packages/core/src/db/connection.ts
    - packages/core/src/index.ts
    - packages/core/package.json
    - packages/server/src/lib/context.ts
    - packages/server/src/app.ts
    - packages/cli/src/lib/context.ts
    - packages/core/src/db/migrate.ts
    - drizzle.config.ts

key-decisions:
  - "Top-level imports for postgres and drizzle-orm/postgres-js in connection.ts (not dynamic) -- simplifies code, mocked in tests"
  - "Type assertion at factory boundary for cloud Database type -- Drizzle query builder API is identical across drivers"
  - "vi.mock hoisting workaround: use vi.fn() inline in factory, retrieve references via dynamic import in beforeEach"
  - "CSP includes unsafe-inline and unsafe-eval for scriptSrc -- required by Slidev/Vue dynamic script evaluation"

patterns-established:
  - "Dual-mode pattern: TEDIFY_MODE env var switches between local (PGLite + LocalFS) and cloud (postgres.js + S3) adapters"
  - "Cloud context skips pushSchema entirely -- cloud uses drizzle-kit migrate, not push"
  - "S3Adapter key pattern: presentations/{presId}/{relativePath} for all file operations"

requirements-completed: [DEPL-02]

# Metrics
duration: 6min
completed: 2026-03-14
---

# Phase 7 Plan 1: Cloud Adapters Summary

**S3Adapter for Cloudflare R2, postgres.js connection factory, dual-mode context detection, CSP headers for Google Slides embeds, and dual-mode migration script**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-14T05:12:33Z
- **Completed:** 2026-03-14T05:18:09Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments
- S3Adapter (158 lines) implementing all 7 StorageAdapter methods with Cloudflare R2 endpoint
- Cloud database connection factory using postgres.js with ssl: 'prefer'
- Server and CLI context.ts detect TEDIFY_MODE=cloud and instantiate cloud adapters
- CSP headers via secureHeaders middleware with frameSrc for Google Slides embeds
- Migration script and drizzle.config.ts both support local/cloud modes
- 22 new tests (15 S3Adapter + 3 cloud connection + 4 cloud context), 321 total passing

## Task Commits

Each task was committed atomically (TDD: test then feat):

1. **Task 1: S3Adapter and cloud database connection factory**
   - `f1bb255` (test) - Failing tests for S3Adapter and cloud connection
   - `b894987` (feat) - S3Adapter implementation and cloud connection factory
2. **Task 2: Cloud mode context, CSP headers, and migration script**
   - `54dee20` (test) - Failing tests for cloud mode context initialization
   - `f8c7c05` (feat) - Cloud mode context, CSP headers, dual-mode migration

## Files Created/Modified
- `packages/core/src/storage/s3.ts` - S3Adapter class for Cloudflare R2 (158 lines)
- `packages/core/src/db/connection.ts` - Dual-mode createDatabase() factory
- `packages/core/src/index.ts` - Barrel exports for S3Adapter and S3AdapterConfig
- `packages/core/package.json` - Added postgres and @aws-sdk/client-s3 dependencies
- `packages/server/src/lib/context.ts` - Cloud mode detection with S3Adapter + postgres.js
- `packages/server/src/app.ts` - CSP headers via secureHeaders middleware
- `packages/cli/src/lib/context.ts` - Cloud mode detection (same pattern as server)
- `packages/core/src/db/migrate.ts` - Dual-mode migration runner
- `drizzle.config.ts` - Mode-aware drizzle-kit configuration
- `packages/core/src/storage/__tests__/s3-adapter.test.ts` - 15 S3Adapter unit tests
- `packages/core/src/db/__tests__/cloud-connection.test.ts` - 3 cloud connection tests
- `packages/server/src/__tests__/cloud-context.test.ts` - 4 cloud context tests

## Decisions Made
- Used top-level imports for postgres and drizzle-orm/postgres-js (not dynamic) -- simplifies connection.ts, tests mock at module level
- Type assertion (`as unknown as Database`) at factory boundary -- Drizzle query builder API is identical across PGLite and postgres.js drivers
- vi.mock hoisting workaround: inline vi.fn() in factory, retrieve mock references via dynamic import in beforeEach
- CSP includes `'unsafe-inline'` and `'unsafe-eval'` for scriptSrc -- required by Slidev/Vue dynamic script evaluation

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed vi.mock hoisting in cloud-connection.test.ts**
- **Found during:** Task 1 (TDD GREEN phase)
- **Issue:** Test declared `const mockDrizzle` then referenced it inside vi.mock factory, but vi.mock is hoisted above variable declarations
- **Fix:** Moved vi.fn() inline into factory, retrieved mock references via dynamic import in beforeEach
- **Files modified:** packages/core/src/db/__tests__/cloud-connection.test.ts
- **Verification:** All 3 cloud connection tests pass
- **Committed in:** b894987 (Task 1 feat commit)

**2. [Rule 1 - Bug] Fixed vi.mock hoisting in cloud-context.test.ts**
- **Found during:** Task 2 (TDD RED phase)
- **Issue:** Same hoisting issue -- `const mockDb` referenced in vi.mock('@tedify/core') factory
- **Fix:** Same pattern: inline vi.fn() in factory, dynamic import for mock references
- **Files modified:** packages/server/src/__tests__/cloud-context.test.ts
- **Verification:** All 4 cloud context tests pass
- **Committed in:** f8c7c05 (Task 2 feat commit)

---

**Total deviations:** 2 auto-fixed (2 bugs -- vi.mock hoisting)
**Impact on plan:** Both fixes were test infrastructure issues, not production code changes. No scope creep.

## Issues Encountered
None beyond the vi.mock hoisting issues documented above.

## User Setup Required

External services require manual configuration for cloud deployment:
- **Cloudflare R2:** Create bucket, enable public access, generate API tokens
- **Environment variables:** `R2_BUCKET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL`, `DATABASE_URL`, `TEDIFY_MODE=cloud`

## Next Phase Readiness
- Cloud adapters ready for integration with deployment pipeline (Plan 07-02)
- All existing local-mode functionality preserved (321 tests passing)
- Migration script ready for production Postgres schema deployment

## Self-Check: PASSED

- All 11 created/modified files verified present on disk
- All 4 commit hashes verified in git log
- 321 tests passing (full suite)

---
*Phase: 07-cloud-deployment-slidev-verification*
*Completed: 2026-03-14*
