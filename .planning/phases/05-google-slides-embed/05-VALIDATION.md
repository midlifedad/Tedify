---
phase: 5
slug: google-slides-embed
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-14
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.x |
| **Config file** | `vitest.config.ts` (root workspace, exists) |
| **Quick run command** | `pnpm vitest run --reporter=verbose` |
| **Full suite command** | `pnpm vitest run` |
| **Estimated runtime** | ~14 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run --reporter=verbose`
- **After every plan wave:** Run `pnpm vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 14 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 5-01-01 | 01 | 1 | GSLD-04 | unit | `pnpm vitest run packages/core/src/__tests__/google-slides-url.test.ts` | ❌ W0 | ⬜ pending |
| 5-01-02 | 01 | 1 | GSLD-01,GSLD-02,GSLD-03 | unit | `pnpm vitest run packages/core/src/operations/__tests__/embeds.test.ts` | ❌ W0 | ⬜ pending |
| 5-01-03 | 01 | 1 | GSLD-01 | integration | `pnpm vitest run packages/cli/src/__tests__/embed-commands.test.ts packages/mcp/src/__tests__/embed-tools.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/core/src/__tests__/google-slides-url.test.ts` — URL parser tests
- [ ] `packages/core/src/operations/__tests__/embeds.test.ts` — embed CRUD tests
- [ ] `packages/cli/src/__tests__/embed-commands.test.ts` — CLI embed command tests
- [ ] `packages/mcp/src/__tests__/embed-tools.test.ts` — MCP embed tool tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Embedded Google Slide renders in Slidev iframe | GSLD-02 | Requires running Slidev dev server + browser + internet | Create embed slide, run `tedify serve`, verify iframe loads Google Slides content |
| Embed badge visible in Slidev overview grid | GSLD-03 | Requires browser rendering of Slidev overview mode | Open overview mode, verify embed slides show badge |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 14s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
