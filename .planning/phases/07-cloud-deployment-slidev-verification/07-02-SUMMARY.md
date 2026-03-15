---
phase: 07-cloud-deployment-slidev-verification
plan: 02
subsystem: infra
tags: [railway, docker, deployment, production-build, tsc-b, multi-stage-dockerfile]

# Dependency graph
requires:
  - phase: 07-cloud-deployment-slidev-verification
    provides: S3Adapter, cloud database factory, dual-mode context, CSP headers (Plan 01)
  - phase: 06-dashboard-ui
    provides: Vue SPA dashboard built by Vite to packages/server/public/
provides:
  - railway.json deployment configuration for Railway (Dockerfile builder)
  - Multi-stage Dockerfile (node:22-slim builder + runner)
  - Production build pipeline via tsc -b with project references
  - tsconfig.build.json files for server/cli/mcp (test exclusion, no customConditions)
  - Production start script (node dist/index.js) for server
  - .dockerignore for efficient Docker builds
affects: [deployment, cloud-hosting, ci-cd]

# Tech tracking
tech-stack:
  added: ["@types/node (dev)", "@types/ws (dev)"]
  patterns: [multi-stage Dockerfile for pnpm monorepo, tsc -b project references with composite tsconfigs, tsconfig.build.json for production compilation]

key-files:
  created:
    - railway.json
    - Dockerfile
    - .dockerignore
    - tsconfig.json
    - packages/server/tsconfig.build.json
    - packages/cli/tsconfig.build.json
    - packages/mcp/tsconfig.build.json
  modified:
    - package.json
    - packages/server/package.json
    - packages/core/tsconfig.json
    - packages/core/package.json
    - packages/mcp/package.json
    - pnpm-lock.yaml

key-decisions:
  - "Dockerfile builder (not Nixpacks) -- reliable pnpm monorepo builds with explicit control"
  - "tsconfig.build.json per package -- separates production compilation (no tests, no customConditions) from dev experience"
  - "Root tsconfig.json with project references -- enables tsc -b for ordered multi-package builds"
  - "composite:true on core tsconfig -- required for project references in tsc -b"
  - "Server start script changed from tsx to node dist/index.js -- production uses compiled output"
  - "drizzle-kit generate runs in builder stage -- ensures migration SQL files available for cloud deployment"

patterns-established:
  - "Production build: tsc -b tsconfig.json (project references) then pnpm build:dashboard (Vite SPA)"
  - "tsconfig.build.json pattern: extends base, removes customConditions, excludes __tests__ dirs, adds project references"
  - "Multi-stage Docker: builder installs all deps + builds, runner copies only dist/ + public/ + prod deps"

requirements-completed: [DEPL-03]

# Metrics
duration: 6min
completed: 2026-03-14
---

# Phase 7 Plan 2: Railway Deployment Summary

**Multi-stage Dockerfile, railway.json config, and production tsc -b build pipeline with project references for Railway cloud deployment**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-14T05:23:00Z
- **Completed:** 2026-03-14T05:28:41Z
- **Tasks:** 2 (1 auto + 1 checkpoint auto-approved)
- **Files modified:** 13

## Accomplishments
- Multi-stage Dockerfile (node:22-slim) with pnpm monorepo support, layer caching for dependencies, and production-only runner stage
- railway.json pointing at Dockerfile builder with ON_FAILURE restart policy (max 5 retries)
- Fixed production build pipeline: root tsconfig.json with project references enables `tsc -b` for ordered compilation of core -> server/cli/mcp
- Created tsconfig.build.json for server, cli, and mcp packages -- excludes test files and removes `customConditions` so `@tedify/core` resolves through compiled `dist/` instead of source
- Server package.json updated: `start` uses `node dist/index.js` (production), `dev` uses `tsx` (development)
- All 328 tests still passing after tsconfig changes

## Task Commits

Each task was committed atomically:

1. **Task 1: Railway deployment configuration and server build setup** - `659b2fc` (feat)
2. **Task 2: Verify live Railway deployment** - Auto-approved (checkpoint:human-verify in auto mode)

## Files Created/Modified
- `railway.json` - Railway deployment configuration (Dockerfile builder, start command, restart policy)
- `Dockerfile` - Multi-stage build: node:22-slim builder (install, tsc -b, vite build, drizzle generate) + slim runner (dist + public + prod deps)
- `.dockerignore` - Excludes node_modules, dist, data, .git, .env from Docker context
- `tsconfig.json` - Root project references for tsc -b (references core, server/cli/mcp build configs)
- `packages/server/tsconfig.build.json` - Production build config (no tests, no customConditions, references core)
- `packages/cli/tsconfig.build.json` - Production build config (same pattern)
- `packages/mcp/tsconfig.build.json` - Production build config (same pattern)
- `package.json` - Updated build script to `tsc -b tsconfig.json`
- `packages/server/package.json` - start: node dist/index.js, dev: tsx src/index.ts, added @types/ws
- `packages/core/tsconfig.json` - Added composite:true, exclude __tests__ for project references
- `packages/core/package.json` - Added @types/node devDependency
- `packages/mcp/package.json` - Added @types/node devDependency
- `pnpm-lock.yaml` - Updated with new devDependencies

## Decisions Made
- Used Dockerfile builder instead of Nixpacks -- Nixpacks struggles with pnpm monorepo workspace resolution; explicit Dockerfile gives full control over build steps
- Created separate tsconfig.build.json files rather than modifying existing tsconfigs -- preserves the `customConditions: ["@tedify/source"]` live-types developer experience while enabling strict production compilation
- Added `composite: true` to core tsconfig and `exclude: ["src/**/__tests__"]` -- required by tsc -b project references to produce `.d.ts` declaration files that downstream packages consume
- Changed server `start` script from `tsx src/index.ts` to `node dist/index.js` -- production container should not include tsx; compiled output is faster and has no dev dependency
- Added `@types/node` and `@types/ws` as explicit dev dependencies -- tsc -b with composite mode is stricter about type resolution than standalone tsc

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created root tsconfig.json with project references**
- **Found during:** Task 1 (build verification)
- **Issue:** `pnpm build` (`tsc -b`) requires a root tsconfig.json which didn't exist. No root tsconfig was ever committed to the repo.
- **Fix:** Created tsconfig.json with project references to core and tsconfig.build.json for server/cli/mcp
- **Files created:** tsconfig.json, packages/server/tsconfig.build.json, packages/cli/tsconfig.build.json, packages/mcp/tsconfig.build.json
- **Verification:** `pnpm build` completes successfully
- **Committed in:** 659b2fc (Task 1 commit)

**2. [Rule 3 - Blocking] Added @types/node to core and mcp packages**
- **Found during:** Task 1 (build verification)
- **Issue:** tsc -b with composite:true is stricter about type resolution. Node.js globals (`process`, `node:fs`, `node:path`) were unresolvable without explicit @types/node
- **Fix:** Added @types/node as devDependency to @tedify/core and @tedify/mcp, @types/ws to @tedify/server
- **Files modified:** packages/core/package.json, packages/mcp/package.json, packages/server/package.json, pnpm-lock.yaml
- **Verification:** `pnpm build` completes without type errors
- **Committed in:** 659b2fc (Task 1 commit)

**3. [Rule 3 - Blocking] Excluded test directories from core tsconfig for composite mode**
- **Found during:** Task 1 (build verification)
- **Issue:** Test files under src/db/__tests__/, src/operations/__tests__/ etc. reference helpers outside rootDir boundary, failing composite compilation
- **Fix:** Added `"exclude": ["src/**/__tests__"]` to core tsconfig.json and created tsconfig.build.json for downstream packages that also excludes tests
- **Files modified:** packages/core/tsconfig.json
- **Verification:** `pnpm build` and all 328 tests still pass
- **Committed in:** 659b2fc (Task 1 commit)

---

**Total deviations:** 3 auto-fixed (3 blocking issues -- all related to production build pipeline)
**Impact on plan:** All fixes necessary to make `tsc -b` work for production builds. No scope creep -- these are build infrastructure requirements that enable the Dockerfile to compile the monorepo.

## Issues Encountered
None beyond the build pipeline issues documented as deviations above.

## User Setup Required

External services require manual configuration for live deployment:
- **Railway:** Create project, add Postgres plugin, connect GitHub repo, set environment variables, add custom domain tedify.app
- **DNS:** Configure CNAME record for tedify.app pointing to Railway-provided domain
- **Environment variables:** TEDIFY_MODE=cloud, DATABASE_URL, R2_BUCKET, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL, PORT=3100

**Note:** Task 2 (live deployment verification) was auto-approved in auto mode. Actual deployment to tedify.app requires the above manual setup steps.

## Next Phase Readiness
- Deployment configuration files committed and ready for Railway auto-deploy on push
- Production build pipeline verified: tsc -b + vite build + drizzle generate all succeed
- All 328 tests passing -- no regressions from build config changes
- Plan 07-03 (Slidev feature verification) has no dependency on live deployment

## Self-Check: PASSED

- All 7 created files verified present on disk
- All 6 modified files verified in git
- Commit 659b2fc verified in git log
- 328 tests passing (full suite)

---
*Phase: 07-cloud-deployment-slidev-verification*
*Completed: 2026-03-14*
