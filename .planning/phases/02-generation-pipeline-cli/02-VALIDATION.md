---
phase: 2
slug: generation-pipeline-cli
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-14
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.x |
| **Config file** | `vitest.config.ts` (root workspace) |
| **Quick run command** | `pnpm test -- --run` |
| **Full suite command** | `pnpm test` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm test -- --run`
- **After every plan wave:** Run `pnpm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 2-01-01 | 01 | 1 | GEN-01 | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "generates manifest"` | ❌ W0 | ⬜ pending |
| 2-01-02 | 01 | 1 | GEN-02 | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "regeneration"` | ❌ W0 | ⬜ pending |
| 2-01-03 | 01 | 1 | GEN-03 | unit (perf) | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "performance"` | ❌ W0 | ⬜ pending |
| 2-01-04 | 01 | 1 | GEN-04 | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "frontmatter"` | ❌ W0 | ⬜ pending |
| 2-01-05 | 01 | 1 | ASSET-01 | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "asset"` | ❌ W0 | ⬜ pending |
| 2-02-01 | 02 | 2 | CLI-01 | integration | `pnpm test -- --run packages/cli/src/__tests__/commands.test.ts` | ❌ W0 | ⬜ pending |
| 2-02-02 | 02 | 2 | CLI-02 | integration | `pnpm test -- --run packages/cli/src/__tests__/output.test.ts` | ❌ W0 | ⬜ pending |
| 2-03-01 | 03 | 3 | PRES-08 | unit (mock) | `pnpm test -- --run packages/cli/src/__tests__/serve.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/core/src/generation/__tests__/generate.test.ts` — covers GEN-01, GEN-02, GEN-03, GEN-04, ASSET-01
- [ ] `packages/cli/src/__tests__/commands.test.ts` — covers CLI-01
- [ ] `packages/cli/src/__tests__/output.test.ts` — covers CLI-02
- [ ] `packages/cli/src/__tests__/serve.test.ts` — covers PRES-08
- [ ] `packages/cli/package.json` — new package scaffolding
- [ ] `packages/cli/tsconfig.json` — extends base config

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| `tedify serve` opens Slidev in browser | PRES-08 | Requires running server + browser | Run `tedify serve <id>`, verify browser opens at localhost:3030 |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
