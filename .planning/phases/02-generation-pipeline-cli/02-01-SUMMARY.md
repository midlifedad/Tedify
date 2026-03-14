---
phase: 02-generation-pipeline-cli
plan: 01
subsystem: generation
tags: [slidev, manifest, src-import, vitest, tdd]

# Dependency graph
requires:
  - phase: 01-data-layer-monorepo-foundation
    provides: "CRUD operations (listSlides, getPresentation), StorageAdapter, PGLite schema"
provides:
  - "generateManifest function in @tedify/core"
  - "GenerateResult type"
  - "Manifest-based slides.md generation with Slidev src: import pattern"
affects: [02-generation-pipeline-cli, 03-mcp-server-live-reload]

# Tech tracking
tech-stack:
  added: []
  patterns: ["Slidev src: import manifest pattern", "Headmatter vs per-slide frontmatter separation"]

key-files:
  created:
    - "packages/core/src/generation/generate.ts"
    - "packages/core/src/generation/__tests__/generate.test.ts"
  modified:
    - "packages/core/src/index.ts"

key-decisions:
  - "Manifest src: entries contain ONLY src: path -- no inline frontmatter (avoids Slidev merge priority override)"
  - "YAML title escaped with backslash-quote for titles containing double quotes"
  - "Manifest trailing newline ensures clean file ending"

patterns-established:
  - "Generation functions follow same DI pattern as operations: (db, storage, id) args"
  - "TDD RED-GREEN for generation pipeline features"

requirements-completed: [GEN-01, GEN-02, GEN-03, GEN-04, ASSET-01]

# Metrics
duration: 2min
completed: 2026-03-14
---

# Phase 2 Plan 1: Generation Pipeline Summary

**Manifest-based slides.md generation using Slidev src: import pattern with 8 test cases covering ordering, frontmatter isolation, performance, and asset passthrough**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-14T01:43:29Z
- **Completed:** 2026-03-14T01:45:42Z
- **Tasks:** 2 (TDD RED + GREEN)
- **Files modified:** 3

## Accomplishments
- generateManifest function produces valid Slidev manifest with headmatter (theme, title) and src: entries for each slide in DB position order
- Manifest uses Slidev's native src: import pattern, eliminating HMR infinite loops -- manifest only changes on structural operations
- Per-slide frontmatter stays in individual .md files (not leaked into manifest entries)
- 50-slide generation completes well under 50ms threshold
- Asset URLs in slide content pass through unchanged

## Task Commits

Each task was committed atomically:

1. **Task 1: Write generation pipeline tests (RED)** - `3890877` (test)
2. **Task 2: Implement generateManifest and export from barrel (GREEN)** - `a407973` (feat)

_TDD approach: RED phase wrote 8 failing tests, GREEN phase implemented generateManifest to make all pass._

## Files Created/Modified
- `packages/core/src/generation/generate.ts` - generateManifest function with GenerateResult type
- `packages/core/src/generation/__tests__/generate.test.ts` - 8 test cases for generation pipeline
- `packages/core/src/index.ts` - Added generation exports to barrel

## Decisions Made
- Manifest src: entries contain ONLY the src: property -- no additional frontmatter properties alongside it, to avoid Slidev's frontmatter merging priority overriding per-slide settings
- Title values escaped with backslash-quote in YAML headmatter for safety with special characters
- Generation function follows the same dependency injection pattern (db, storage, id) as all other operations

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- generateManifest is ready for use by CLI commands (Plan 02-02) and serve command (Plan 02-03)
- The generation pipeline can be called after any structural change (add/remove/reorder slide) to update slides.md
- All 68 tests passing (60 prior + 8 new generation tests)

## Self-Check: PASSED

- [x] `packages/core/src/generation/generate.ts` -- FOUND
- [x] `packages/core/src/generation/__tests__/generate.test.ts` -- FOUND
- [x] `02-01-SUMMARY.md` -- FOUND
- [x] Commit `3890877` -- FOUND
- [x] Commit `a407973` -- FOUND
- [x] 68/68 tests passing

---
*Phase: 02-generation-pipeline-cli*
*Completed: 2026-03-14*
