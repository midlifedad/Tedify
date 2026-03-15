---
phase: 7
slug: cloud-deployment-slidev-verification
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-14
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.x |
| **Config file** | `vitest.config.ts` (root workspace, exists) |
| **Quick run command** | `pnpm vitest run --reporter=verbose` |
| **Full suite command** | `pnpm vitest run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run --reporter=verbose`
- **After every plan wave:** Run `pnpm vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 7-01-01 | 01 | 1 | DEPL-02 | unit | `pnpm vitest run packages/core/src/storage/__tests__/` | ❌ W0 | ⬜ pending |
| 7-01-02 | 01 | 1 | DEPL-02 | unit | `pnpm vitest run packages/core/src/db/__tests__/` | ❌ W0 | ⬜ pending |
| 7-02-01 | 02 | 2 | DEPL-03 | manual | N/A (Railway deployment) | N/A | ⬜ pending |
| 7-03-01 | 03 | 2 | SLVD-01,SLVD-02,SLVD-03 | manual | N/A (Slidev verification) | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/core/src/storage/__tests__/s3-adapter.test.ts` — S3Adapter unit tests
- [ ] `packages/core/src/db/__tests__/cloud-connection.test.ts` — Cloud Postgres connection tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Application accessible at tedify.app | DEPL-03 | Requires live deployment + DNS | Deploy to Railway, verify HTTPS loads dashboard |
| Presenter mode works | SLVD-01 | Requires Slidev dev server + browser | Run `tedify serve`, press P for presenter view, verify speaker notes |
| PDF export via Playwright | SLVD-02 | Requires Playwright browser binary | Run `slidev export`, verify PDF output |
| Transitions and animations work | SLVD-03 | Requires browser rendering | Create slides with transitions, verify in browser |
| Asset URLs resolve to R2 | DEPL-02 | Requires live R2 bucket | Upload asset, verify `/@tedify-assets/` URL serves from R2 |
| CSP headers allow Google Slides embeds | DEPL-02 | Requires browser + live embed | Create embed slide, verify iframe loads in cloud deployment |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
