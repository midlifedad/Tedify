---
phase: 1
slug: data-layer-monorepo-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-13
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.x |
| **Config file** | `vitest.config.ts` in root (Wave 0 installs) |
| **Quick run command** | `pnpm test --filter @tedify/core` |
| **Full suite command** | `pnpm -r test` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run packages/core --reporter=verbose`
- **After every plan wave:** Run `pnpm -r test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 1-01-01 | 01 | 1 | PRES-01 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "create" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-01-02 | 01 | 1 | PRES-02 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "list" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-01-03 | 01 | 1 | PRES-03 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "archive" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-01-04 | 01 | 1 | PRES-04 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "search" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-01-05 | 01 | 1 | PRES-05 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "delete" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-01-06 | 01 | 1 | PRES-06 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "get" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-01-07 | 01 | 1 | PRES-07 | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "update" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-02-01 | 02 | 1 | SLIDE-01 | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "create" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-02-02 | 02 | 1 | SLIDE-02 | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "read" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-02-03 | 02 | 1 | SLIDE-03 | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "update" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-02-04 | 02 | 1 | SLIDE-04 | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "delete" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-02-05 | 02 | 1 | SLIDE-05 | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "reorder" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-02-06 | 02 | 1 | SLIDE-06 | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "duplicate" --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-03-01 | 03 | 1 | DEPL-01 | integration | `pnpm vitest run packages/core/src/__tests__/integration.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| 1-03-02 | 03 | 1 | ASSET-01 | unit | `pnpm vitest run packages/core/src/storage/__tests__/adapter.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — root-level Vitest configuration with projects mode
- [ ] `packages/core/vitest.config.ts` — per-package Vitest config
- [ ] `packages/core/src/operations/__tests__/presentations.test.ts` — presentation CRUD tests
- [ ] `packages/core/src/operations/__tests__/slides.test.ts` — slide CRUD + storage tests
- [ ] `packages/core/src/storage/__tests__/adapter.test.ts` — StorageAdapter + asset URL tests
- [ ] `packages/core/src/__tests__/integration.test.ts` — end-to-end PGLite + LocalFS integration
- [ ] `packages/core/src/__tests__/helpers/setup-db.ts` — shared test helper for PGLite + pushSchema
- [ ] Framework install: `pnpm add -D vitest` at root

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Cross-package imports work | DEPL-01 | Build tooling | `pnpm build && node -e "import('@tedify/core')"` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
