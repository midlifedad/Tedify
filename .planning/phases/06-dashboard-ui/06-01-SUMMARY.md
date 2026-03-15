---
phase: 06-dashboard-ui
plan: 01
subsystem: dashboard
tags: [vue3, unocss, vite, spa, api-client, websocket, dashboard]
dependency_graph:
  requires: ["@tedify/server HTTP API", "@tedify/server WebSocket"]
  provides: ["@tedify/dashboard package", "API client", "WebSocket composable", "usePresentations composable", "DashboardView", "Vue router with 3 routes"]
  affects: ["vitest.config.ts", "package.json"]
tech_stack:
  added: ["vue@3.5", "vue-router@4.5", "unocss@66.0", "@unocss/preset-wind3@66.0", "@vitejs/plugin-vue", "@vue/test-utils", "happy-dom"]
  patterns: ["API envelope unwrapping", "WebSocket singleton with auto-reconnect", "Vue composables for reactive state", "Vite proxy for dev server"]
key_files:
  created:
    - packages/dashboard/package.json
    - packages/dashboard/tsconfig.json
    - packages/dashboard/vite.config.ts
    - packages/dashboard/uno.config.ts
    - packages/dashboard/index.html
    - packages/dashboard/src/main.ts
    - packages/dashboard/src/App.vue
    - packages/dashboard/src/router/index.ts
    - packages/dashboard/src/api/client.ts
    - packages/dashboard/src/composables/useWebSocket.ts
    - packages/dashboard/src/composables/usePresentations.ts
    - packages/dashboard/src/views/DashboardView.vue
    - packages/dashboard/src/views/PresentationView.vue
    - packages/dashboard/src/views/BrowserView.vue
    - packages/dashboard/src/components/PresentationCard.vue
    - packages/dashboard/src/components/SearchBar.vue
    - packages/dashboard/src/__tests__/client.test.ts
    - packages/dashboard/src/__tests__/DashboardView.test.ts
  modified:
    - vitest.config.ts
    - package.json
decisions:
  - "@vitejs/plugin-vue added to root devDeps because Vitest runs from root and pnpm strict hoisting prevents resolving it from dashboard package"
  - "vue, @vue/test-utils, happy-dom added to root devDeps for same pnpm hoisting reason"
  - "environmentMatchGlobs used for happy-dom environment despite deprecation warning -- functional and matches plan spec"
metrics:
  duration: 4min
  completed: "2026-03-14T04:37:32Z"
  tasks: 2
  files_created: 18
  files_modified: 2
  tests_added: 9
  total_tests: 282
---

# Phase 6 Plan 01: Dashboard Package Scaffold & Presentation Grid Summary

Vue 3 SPA package with typed API client, WebSocket auto-reconnect composable, and responsive presentation card grid with debounced search.

## Task Results

| Task | Name | Commit | Tests |
|------|------|--------|-------|
| 1 | Scaffold @tedify/dashboard package with routing, API client, and WebSocket composable | d95eea1 | 6 |
| 2 | Implement DashboardView with presentation card grid and search | 108fc23 | 3 |

## What Was Built

### Task 1: Package Scaffold
- **@tedify/dashboard** package with Vue 3, UnoCSS (preset-wind3), Vite dev server
- **Vite config** proxies `/api` to localhost:3100 and `/ws` with WebSocket upgrade
- **Build output** targets `packages/server/public/` for Hono static serving
- **Hash-mode router** with 3 routes: `/` (DashboardView), `/presentation/:id` (PresentationView stub), `/browse` (BrowserView stub)
- **API client** (`apiGet`, `apiPost`, `apiPatch`, `apiPut`, `apiDelete`) unwraps `{ ok, data }` envelope, throws on error
- **WebSocket composable** -- module-level singleton, auto-reconnect with exponential backoff (1s base, 30s max), `on`/`off` listener pattern
- **usePresentations composable** -- reactive `presentations`, `loading`, `searchQuery` refs; auto-refetches on WebSocket `presentation:*` and `slide:*` events

### Task 2: DashboardView & Components
- **SearchBar** -- SVG magnifying glass icon, `v-model` binding, styled input with focus ring
- **PresentationCard** -- router-link to presentation detail, title (truncated), description (2-line clamp), slide count badge, formatted date, archived opacity
- **DashboardView** -- responsive grid (1/2/3 columns), 300ms debounced search (triggers at 2+ chars), loading state, empty state, "New Presentation" placeholder button

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added @vitejs/plugin-vue to root vitest.config.ts**
- **Found during:** Task 2
- **Issue:** Vitest could not parse `.vue` SFC files when running dashboard tests from the root config
- **Fix:** Added `vue()` plugin import to `vitest.config.ts` and `@vitejs/plugin-vue` to root `devDependencies`
- **Files modified:** `vitest.config.ts`, `package.json`
- **Commit:** 108fc23

**2. [Rule 3 - Blocking] Added vue, @vue/test-utils, happy-dom to root devDependencies**
- **Found during:** Task 2
- **Issue:** pnpm strict hoisting prevented Vitest from resolving `vue`, `@vue/test-utils` when they were only in the dashboard package
- **Fix:** Added these as root devDependencies so Vitest can resolve them
- **Files modified:** `package.json`
- **Commit:** 108fc23

**3. [Rule 1 - Bug] Added nextTick() in loading state test**
- **Found during:** Task 2
- **Issue:** Vue batches DOM updates; loading state wasn't reflected in DOM immediately after mount
- **Fix:** Added `await nextTick()` before asserting loading text
- **Files modified:** `packages/dashboard/src/__tests__/DashboardView.test.ts`
- **Commit:** 108fc23

## Verification Results

1. `pnpm vitest run packages/dashboard/src/__tests__/` -- 9 tests pass (6 client + 3 DashboardView)
2. `pnpm vitest run` -- 282 tests pass (273 existing + 9 new)
3. `packages/dashboard/` directory exists with all scaffold files
4. Router defines 3 routes (`/`, `/presentation/:id`, `/browse`)
5. API client unwraps `{ ok, data }` envelope correctly

## Self-Check: PASSED

All 18 created files verified on disk. Both commit hashes (d95eea1, 108fc23) verified in git log.
