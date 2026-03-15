---
phase: 4
slug: template-system-component-registry
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-13
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.x |
| **Config file** | `vitest.config.ts` (root workspace, exists) |
| **Quick run command** | `pnpm vitest run --reporter=verbose` |
| **Full suite command** | `pnpm vitest run` |
| **Estimated runtime** | ~12 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run --reporter=verbose`
- **After every plan wave:** Run `pnpm vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 12 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 4-01-01 | 01 | 1 | TMPL-01 | unit | `pnpm vitest run packages/core/src/operations/__tests__/templates.test.ts` | ❌ W0 | ⬜ pending |
| 4-01-02 | 01 | 1 | TMPL-02,TMPL-03,TMPL-04 | unit | `pnpm vitest run packages/core/src/operations/__tests__/templates.test.ts` | ❌ W0 | ⬜ pending |
| 4-01-03 | 01 | 1 | TMPL-05 | unit | `pnpm vitest run packages/core/src/seed/__tests__/seed.test.ts` | ❌ W0 | ⬜ pending |
| 4-02-01 | 02 | 1 | COMP-01,COMP-02,COMP-03 | unit | `pnpm vitest run packages/core/src/operations/__tests__/components.test.ts` | ❌ W0 | ⬜ pending |
| 4-02-02 | 02 | 1 | COMP-04 | unit | `pnpm vitest run packages/core/src/seed/__tests__/seed.test.ts` | ❌ W0 | ⬜ pending |
| 4-02-03 | 02 | 1 | COMP-05 | unit | `pnpm vitest run packages/core/src/operations/__tests__/components.test.ts` | ❌ W0 | ⬜ pending |
| 4-03-01 | 03 | 2 | CLI-03 | integration | `pnpm vitest run packages/cli/src/__tests__/template-commands.test.ts` | ❌ W0 | ⬜ pending |
| 4-03-02 | 03 | 2 | CLI-03 | integration | `pnpm vitest run packages/cli/src/__tests__/component-commands.test.ts` | ❌ W0 | ⬜ pending |
| 4-03-03 | 03 | 2 | MCP-02 | integration | `pnpm vitest run packages/mcp/src/__tests__/template-tools.test.ts` | ❌ W0 | ⬜ pending |
| 4-03-04 | 03 | 2 | MCP-03 | integration | `pnpm vitest run packages/mcp/src/__tests__/component-tools.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/core/src/operations/__tests__/templates.test.ts` — template CRUD + apply tests
- [ ] `packages/core/src/operations/__tests__/components.test.ts` — component CRUD + search + install tests
- [ ] `packages/core/src/seed/__tests__/seed.test.ts` — built-in template and component seed tests
- [ ] `packages/cli/src/__tests__/template-commands.test.ts` — CLI template command tests
- [ ] `packages/cli/src/__tests__/component-commands.test.ts` — CLI component command tests
- [ ] `packages/mcp/src/__tests__/template-tools.test.ts` — MCP template tool tests
- [ ] `packages/mcp/src/__tests__/component-tools.test.ts` — MCP component tool tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Template-based slide renders correctly in Slidev | TMPL-03 | Requires running Slidev dev server | Apply a template, run `tedify serve`, verify rendered slide matches expected output |
| Curated component renders in browser | COMP-04 | Requires browser + component source files installed | Install component deps, place Vue file, verify rendering |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 12s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
