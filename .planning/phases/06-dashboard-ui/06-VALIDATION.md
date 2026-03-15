---
phase: 6
slug: dashboard-ui
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-14
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.x |
| **Config file** | `vitest.config.ts` (root workspace, exists) |
| **Quick run command** | `pnpm vitest run --reporter=verbose` |
| **Full suite command** | `pnpm vitest run` |
| **Estimated runtime** | ~18 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run --reporter=verbose`
- **After every plan wave:** Run `pnpm vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 18 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 6-01-01 | 01 | 1 | UI-01 | unit | `pnpm vitest run packages/dashboard/src/__tests__/` | ❌ W0 | ⬜ pending |
| 6-02-01 | 02 | 2 | UI-02 | unit | `pnpm vitest run packages/dashboard/src/__tests__/` | ❌ W0 | ⬜ pending |
| 6-03-01 | 03 | 3 | UI-03,UI-04,UI-05 | unit | `pnpm vitest run packages/dashboard/src/__tests__/` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/dashboard/package.json` — new package scaffolding
- [ ] `packages/dashboard/vite.config.ts` — Vite config with UnoCSS + API proxy
- [ ] `packages/dashboard/tsconfig.json` — extends tsconfig.base.json
- [ ] `packages/dashboard/src/__tests__/` — test directory

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dashboard renders in browser | UI-01 | Requires running dev server + browser | Start dev server, open browser, verify card grid renders |
| Drag-and-drop reordering works | UI-02 | Requires browser interaction | Open slide overview, drag a slide, verify order changes persist |
| Template parameter form renders | UI-05 | Requires browser rendering | Open template-based slide, verify form fields appear |
| Embed badge visible | GSLD-03 | Requires browser rendering | Open overview with embed slide, verify badge visible |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 18s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
