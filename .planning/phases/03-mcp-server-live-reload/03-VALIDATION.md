---
phase: 3
slug: mcp-server-live-reload
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-14
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 3.x |
| **Config file** | `vitest.config.ts` (root workspace, exists) |
| **Quick run command** | `pnpm vitest run --reporter=verbose` |
| **Full suite command** | `pnpm vitest run` |
| **Estimated runtime** | ~8 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm vitest run --reporter=verbose`
- **After every plan wave:** Run `pnpm vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 8 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 3-01-01 | 01 | 1 | MCP-01 | unit | `pnpm vitest run packages/mcp/src/__tests__/tools.test.ts -x` | ❌ W0 | ⬜ pending |
| 3-01-02 | 01 | 1 | MCP-04 | unit | `pnpm vitest run packages/mcp/src/__tests__/stdio.test.ts -x` | ❌ W0 | ⬜ pending |
| 3-01-03 | 01 | 1 | MCP-04 | unit | `pnpm vitest run packages/mcp/src/__tests__/registration.test.ts -x` | ❌ W0 | ⬜ pending |
| 3-02-01 | 02 | 1 | LIVE-01 | integration | `pnpm vitest run packages/server/src/__tests__/ws.test.ts -x` | ❌ W0 | ⬜ pending |
| 3-02-02 | 02 | 1 | LIVE-02 | unit | `pnpm vitest run packages/server/src/__tests__/reconnect.test.ts -x` | ❌ W0 | ⬜ pending |
| 3-03-01 | 03 | 1 | API-01 | integration | `pnpm vitest run packages/server/src/__tests__/api.test.ts -x` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/mcp/package.json` — new package scaffolding
- [ ] `packages/mcp/tsconfig.json` — extends tsconfig.base.json
- [ ] `packages/mcp/src/__tests__/tools.test.ts` — MCP tool handler unit tests
- [ ] `packages/mcp/src/__tests__/stdio.test.ts` — stdout redirect verification
- [ ] `packages/server/package.json` — new package scaffolding
- [ ] `packages/server/tsconfig.json` — extends tsconfig.base.json
- [ ] `packages/server/src/__tests__/api.test.ts` — HTTP endpoint integration tests
- [ ] `packages/server/src/__tests__/ws.test.ts` — WebSocket broadcast tests
- [ ] `packages/server/src/__tests__/reconnect.test.ts` — client reconnect backoff tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| MCP server via Claude Code | MCP-02 | Requires Claude Code client | Add MCP config, verify tools appear in Claude Code |
| Live browser reload | LIVE-01 | Requires browser + running server | Edit a slide, watch browser reload within 1s |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 8s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
