# Phase 6: Dashboard UI - Research

**Researched:** 2026-03-13
**Domain:** Vue 3 SPA, drag-and-drop, Markdown editing, UnoCSS, Hono static serving
**Confidence:** HIGH

## Summary

Phase 6 builds a Vue 3 Single-Page Application (SPA) as a new `@tedify/dashboard` package in the existing pnpm monorepo. The dashboard consumes the HTTP API already built in Phase 3 (`@tedify/server` on port 3100) and receives live updates via the existing WebSocket at `/ws`. All CRUD operations, reordering, template/component browsing, and inline editing are wired through the existing REST endpoints -- no new backend code is needed.

The dashboard uses UnoCSS with `@unocss/preset-wind3` for Tailwind-compatible utility classes (matching the project's architectural constraint that Slidev bundles UnoCSS, not TailwindCSS). It uses `vue-draggable-plus` for drag-and-drop grid reordering, CodeMirror 6 (`vue-codemirror6` + `@codemirror/lang-markdown` + `@codemirror/lang-yaml`) for inline Markdown editing with YAML frontmatter highlighting, and `vue-router` with hash history for client-side routing. The built SPA is served by the existing Hono server via `serveStatic` middleware, keeping the entire system as a single `tedify-server` process.

**Primary recommendation:** Create `packages/dashboard` as a Vite + Vue 3 SPA with UnoCSS. Build to `packages/server/public/`. Serve from Hono with `serveStatic` fallback to `index.html`. No new server package or port required.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| UI-01 | Presentation dashboard with card grid, thumbnails, and search | Vue 3 SPA with UnoCSS grid utilities; `GET /api/presentations` and `GET /api/presentations/search?q=` endpoints exist |
| UI-02 | Drag-and-drop slide reordering in overview grid | `vue-draggable-plus` (SortableJS-based); `PUT /api/presentations/:id/slides/reorder` endpoint exists and triggers regeneration |
| UI-03 | Template and component browser panel with previews | `GET /api/templates?category=`, `GET /api/components?category=`, `GET /api/components/search?q=` endpoints exist; template `markdownTemplate` and component `exampleUsage` fields provide preview content |
| UI-04 | Inline Markdown editor for slide content | CodeMirror 6 via `vue-codemirror6` with `@codemirror/lang-markdown` + `@codemirror/lang-yaml` for frontmatter; `PATCH /api/slides/:id` to save |
| UI-05 | Template-based slides show parameter form fields with toggle to raw mode | Template `parameters` JSON field provides typed param definitions (string/number/boolean); `POST /api/templates/:id/apply` for re-applying; detect via slide's `templateId` field |
</phase_requirements>

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| vue | ^3.5 | UI framework | Project uses Vue 3 (Slidev ecosystem); same component model |
| vite | ^6.0 | Build tool + dev server | Already used across the monorepo; HMR for dashboard dev |
| vue-router | ^4.5 | Client-side routing | Standard Vue 3 router; hash mode avoids server-side fallback complexity |
| unocss | ^66.0 | CSS utility framework | Project constraint: Slidev bundles UnoCSS, not TailwindCSS |
| @unocss/preset-wind3 | ^66.0 | Tailwind-compatible utilities | Provides familiar `flex`, `grid`, `p-4`, `text-lg` classes via UnoCSS engine |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vue-draggable-plus | ^0.6 | Drag-and-drop grid sorting | UI-02: Slide reordering in overview grid |
| vue-codemirror6 | ^1.4 | CodeMirror 6 Vue wrapper | UI-04: Inline Markdown editor |
| codemirror | ^6.0 | Editor engine | Required peer dependency of vue-codemirror6 |
| @codemirror/lang-markdown | ^6.3 | Markdown syntax highlighting | UI-04: Syntax-aware editing |
| @codemirror/lang-yaml | ^6.1 | YAML frontmatter highlighting | UI-04: Slidev frontmatter in `---` blocks |
| @unocss/reset | ^66.0 | CSS reset | Normalize browser defaults |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| vue-draggable-plus | @vue-dnd-kit/components | Newer but less mature; vue-draggable-plus has broader adoption and SortableJS foundation |
| vue-codemirror6 | monaco-editor-vue3 | Monaco is heavier (~2MB vs ~200KB); overkill for Markdown-only editing |
| vue-codemirror6 | textarea + manual highlighting | No syntax highlighting, no frontmatter awareness, poor UX |
| UnoCSS | TailwindCSS | Architectural constraint forbids Tailwind; would conflict with Slidev's bundled UnoCSS |
| Hash router mode | HTML5 history mode | History mode requires server-side fallback configuration; hash mode works without any server changes |

**Installation:**
```bash
# In packages/dashboard
pnpm add vue vue-router vue-draggable-plus vue-codemirror6 codemirror @codemirror/lang-markdown @codemirror/lang-yaml
pnpm add -D vite @vitejs/plugin-vue unocss @unocss/preset-wind3 @unocss/reset typescript
```

## Architecture Patterns

### Recommended Project Structure

```
packages/dashboard/
  src/
    main.ts              # Vue app entry, mount, router install
    App.vue              # Root component with <router-view>
    router/
      index.ts           # Hash-mode router with routes
    api/
      client.ts          # HTTP client (fetch wrapper for /api/*)
      websocket.ts       # WebSocket connection + reconnect logic
    composables/
      usePresentations.ts    # Reactive list, search, CRUD
      useSlides.ts           # Slide list, reorder, CRUD
      useTemplates.ts        # Template list, apply
      useComponents.ts       # Component list, search
      useWebSocket.ts        # WS connection + event dispatch
    views/
      DashboardView.vue      # Presentation card grid (UI-01)
      PresentationView.vue   # Slide overview + editor (UI-02, UI-04, UI-05)
      BrowserView.vue        # Template + component browser (UI-03)
    components/
      PresentationCard.vue   # Card in grid
      SlideGrid.vue          # Drag-and-drop grid (UI-02)
      SlideCard.vue          # Single slide in grid
      MarkdownEditor.vue     # CodeMirror wrapper (UI-04)
      TemplateParamForm.vue  # Parameter form fields (UI-05)
      TemplateBrowser.vue    # Template list + preview
      ComponentBrowser.vue   # Component list + preview
      SearchBar.vue          # Search input
      EmbedBadge.vue         # Google Slides embed indicator
    uno.config.ts        # UnoCSS configuration
  index.html             # SPA entry HTML
  vite.config.ts         # Vite build config
  tsconfig.json          # Extends base tsconfig
  package.json           # @tedify/dashboard
```

### Pattern 1: API Client with Consistent Envelope

**What:** All HTTP API responses follow `{ ok: boolean, data: T }` envelope (established in Phase 3). The dashboard API client unwraps this consistently.

**When to use:** Every API call from the dashboard.

**Example:**
```typescript
// Source: packages/server/src/routes/presentations.ts (existing pattern)
const API_BASE = '/api';

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'API error');
  return json.data as T;
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'API error');
  return json.data as T;
}
```

### Pattern 2: Composable with WebSocket-Driven Reactivity

**What:** Vue composables hold reactive state. WebSocket events trigger refetches, keeping UI in sync with server mutations from any source (CLI, MCP, or UI).

**When to use:** All data-fetching composables.

**Example:**
```typescript
// Source: Vue 3 Composition API pattern
import { ref, onMounted, onUnmounted } from 'vue';
import { apiGet } from '../api/client';
import { useWebSocket } from './useWebSocket';

export function usePresentations() {
  const presentations = ref([]);
  const loading = ref(false);
  const { on, off } = useWebSocket();

  async function fetchAll() {
    loading.value = true;
    presentations.value = await apiGet('/presentations');
    loading.value = false;
  }

  function onEvent(msg: { event: string }) {
    if (msg.event.startsWith('presentation:')) {
      fetchAll(); // Refetch on any presentation mutation
    }
  }

  onMounted(() => {
    fetchAll();
    on('message', onEvent);
  });

  onUnmounted(() => {
    off('message', onEvent);
  });

  return { presentations, loading, fetchAll };
}
```

### Pattern 3: Drag-and-Drop with Optimistic Reorder

**What:** When user drags a slide, update the local array immediately (optimistic), then call `PUT /api/presentations/:id/slides/reorder` with the new order. On failure, revert.

**When to use:** UI-02 slide reordering.

**Example:**
```typescript
// Source: vue-draggable-plus API + existing reorder endpoint
import { VueDraggable } from 'vue-draggable-plus';

// Template: <VueDraggable v-model="slides" @update="onReorder">
async function onReorder() {
  const slideIds = slides.value.map(s => s.id);
  try {
    await apiPut(`/presentations/${presentationId}/slides/reorder`, { slideIds });
  } catch (err) {
    // Revert to previous order on failure
    await fetchSlides();
  }
}
```

### Pattern 4: Hono Serves Dashboard Build Output

**What:** Vite builds the dashboard to `packages/server/public/`. Hono serves static files from this directory and falls back to `index.html` for SPA routes.

**When to use:** Production and development integration.

**Example:**
```typescript
// Source: Hono docs for Node.js serveStatic
import { serveStatic } from '@hono/node-server/serve-static';

// In createApp(), after API routes:
// Serve dashboard static assets
app.use('/assets/*', serveStatic({ root: './public' }));
// SPA fallback: serve index.html for all non-API routes
app.get('*', serveStatic({ root: './public', path: 'index.html' }));
```

### Pattern 5: Template Parameter Form (UI-05)

**What:** When a slide has a `templateId`, parse the template's `parameters` JSON to generate form fields. Each parameter has `name`, `type` (string/number/boolean), `description`, `required`, and `defaultValue`. A toggle switches between form mode and raw Markdown mode.

**When to use:** UI-05 template-based slide editing.

**Example:**
```typescript
// Source: @tedify/core types.ts TemplateParameter interface
interface TemplateParameter {
  name: string;
  type: 'string' | 'number' | 'boolean';
  description: string;
  required: boolean;
  defaultValue?: string;
}

// Parse from template row:
const params: TemplateParameter[] = JSON.parse(template.parameters || '[]');
// Render: input[type=text] for string, input[type=number] for number,
//         checkbox for boolean. Use description as label/placeholder.
```

### Anti-Patterns to Avoid

- **Direct @tedify/core imports in dashboard:** The dashboard must go through the HTTP API, not import core operations directly. This ensures the same transport works in local and cloud modes (API-01 constraint).
- **Polling instead of WebSocket:** The WebSocket live reload (LIVE-01, LIVE-02) already exists. Use `ws://host/ws` for real-time updates, do not poll the API.
- **Building CSS with TailwindCSS:** Project constraint explicitly forbids TailwindCSS (conflicts with Slidev's UnoCSS). Use `@unocss/preset-wind3` for Tailwind-compatible classes.
- **Full page reloads on mutation:** Use Vue reactivity + WebSocket events to update in-place. The SPA should never require a full page reload after a CRUD operation.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Drag-and-drop grid reordering | Custom dragstart/dragend handlers | vue-draggable-plus | Touch support, animation, scroll containers, edge cases |
| Markdown syntax highlighting | Custom textarea + regex highlighting | CodeMirror 6 via vue-codemirror6 | Undo/redo, bracket matching, accessibility, performance |
| CSS utility framework | Custom CSS classes | UnoCSS + preset-wind3 | Atomic CSS, purging, Tailwind compatibility, JIT |
| WebSocket reconnect | Custom reconnect logic | Reuse existing RECONNECTING_WS_SCRIPT pattern from Phase 3 | Exponential backoff, tested, browser-compatible |
| HTTP client | Raw fetch() everywhere | Thin typed wrapper over fetch | Error handling, envelope unwrapping, consistent patterns |
| Client-side routing | hash fragment parsing | vue-router | Nested routes, navigation guards, transitions |

**Key insight:** The backend is complete. All CRUD operations, WebSocket broadcast, and API endpoints exist. The dashboard is purely a frontend consumption layer.

## Common Pitfalls

### Pitfall 1: CORS Issues Between Dashboard Dev Server and API Server

**What goes wrong:** During development, Vite dev server runs on port 5173 while the API server runs on port 3100. Browser blocks cross-origin requests.
**Why it happens:** Vite and Hono are separate processes during development.
**How to avoid:** Configure Vite's `server.proxy` in `vite.config.ts` to proxy `/api/*` and `/ws` to `http://localhost:3100`. The existing Hono CORS middleware also helps, but proxying is cleaner for WebSocket.
**Warning signs:** `Access-Control-Allow-Origin` errors in browser console.

### Pitfall 2: WebSocket URL Mismatch in Development vs Production

**What goes wrong:** Dashboard hardcodes `ws://localhost:3100/ws` which breaks in production or proxy setups.
**Why it happens:** WebSocket URLs are protocol-relative and host-dependent.
**How to avoid:** Derive WebSocket URL from `window.location`: `const wsUrl = \`\${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws\``. In dev with Vite proxy, this works automatically.
**Warning signs:** WebSocket connection failures in non-localhost environments.

### Pitfall 3: Drag-and-Drop Ordering Race Conditions

**What goes wrong:** User drags rapidly; multiple reorder calls fire before previous ones complete. Server state diverges from UI state.
**Why it happens:** Optimistic updates without debouncing or sequencing.
**How to avoid:** Debounce reorder calls (300ms). Cancel in-flight requests when a new drag completes. After final reorder settles, refetch slide list to reconcile.
**Warning signs:** Slides snapping back to wrong positions after rapid dragging.

### Pitfall 4: Template Parameters JSON Parsing Errors

**What goes wrong:** `JSON.parse(template.parameters)` throws when parameters is null or malformed.
**Why it happens:** Some templates have no parameters (null value in DB).
**How to avoid:** Always guard: `const params = template.parameters ? JSON.parse(template.parameters) : []`. Same for component `dependencies` and `exampleUsage`.
**Warning signs:** Blank screens or console errors when viewing certain templates.

### Pitfall 5: UnoCSS Not Scanning Vue SFC Templates

**What goes wrong:** Utility classes in Vue `<template>` blocks are not generated by UnoCSS.
**Why it happens:** UnoCSS content scanning misconfigured; does not include `.vue` files.
**How to avoid:** In `uno.config.ts`, ensure content scanning includes `src/**/*.vue` and `src/**/*.ts`. The `@vitejs/plugin-vue` + UnoCSS Vite plugin handle this automatically when configured correctly.
**Warning signs:** Classes exist in source but produce no CSS output.

### Pitfall 6: Vite Build Output Path vs Hono serveStatic Root

**What goes wrong:** Dashboard builds to `dist/` but Hono looks in `public/`. Assets 404 in production.
**Why it happens:** Default Vite output is `dist/`, but the Hono server expects a known static directory.
**How to avoid:** Set `build.outDir` in dashboard's `vite.config.ts` to resolve to `../server/public/` (or a dedicated directory). Update Hono serveStatic root to match.
**Warning signs:** Dashboard loads in dev but blank page in production.

### Pitfall 7: Slide Content Fetch vs Slide List Fetch

**What goes wrong:** `GET /api/presentations/:id/slides` returns slide metadata (no content). Developer tries to render Markdown content from list response.
**Why it happens:** `listSlides` returns SlideRow (no content field). Content requires `GET /api/slides/:id` which calls `getSlide(db, storage, id)` to read from storage.
**How to avoid:** Fetch slide content lazily when opening the editor (`getSlide`), not from the list endpoint. The list endpoint is for grid thumbnails/metadata only.
**Warning signs:** Undefined content when opening Markdown editor.

## Code Examples

### Vite Config for Dashboard Package

```typescript
// packages/dashboard/vite.config.ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import UnoCSS from 'unocss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [vue(), UnoCSS()],
  build: {
    outDir: path.resolve(__dirname, '../server/public'),
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3100',
      '/ws': {
        target: 'ws://localhost:3100',
        ws: true,
      },
    },
  },
});
```

### UnoCSS Configuration

```typescript
// packages/dashboard/uno.config.ts
import { defineConfig } from 'unocss';
import presetWind3 from '@unocss/preset-wind3';

export default defineConfig({
  presets: [presetWind3()],
  // Content scanning is automatic with Vite plugin
});
```

### Vue Router Setup (Hash Mode)

```typescript
// packages/dashboard/src/router/index.ts
import { createRouter, createWebHashHistory } from 'vue-router';

const routes = [
  { path: '/', name: 'dashboard', component: () => import('../views/DashboardView.vue') },
  { path: '/presentation/:id', name: 'presentation', component: () => import('../views/PresentationView.vue') },
  { path: '/browse', name: 'browse', component: () => import('../views/BrowserView.vue') },
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
});
```

### WebSocket Composable

```typescript
// packages/dashboard/src/composables/useWebSocket.ts
import { ref, onMounted, onUnmounted } from 'vue';

type Listener = (data: { event: string; data?: unknown; timestamp: number }) => void;

const listeners = new Set<Listener>();
let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let attempt = 0;

function getWsUrl(): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

function connect() {
  ws = new WebSocket(getWsUrl());
  ws.onopen = () => { attempt = 0; };
  ws.onmessage = (e) => {
    const data = JSON.parse(e.data);
    for (const fn of listeners) fn(data);
  };
  ws.onclose = () => {
    const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
    attempt++;
    reconnectTimer = setTimeout(connect, delay);
  };
}

export function useWebSocket() {
  const connected = ref(false);

  function on(fn: Listener) { listeners.add(fn); }
  function off(fn: Listener) { listeners.delete(fn); }

  onMounted(() => {
    if (!ws || ws.readyState === WebSocket.CLOSED) connect();
  });

  return { connected, on, off };
}
```

### Hono Static Serving Integration

```typescript
// Addition to packages/server/src/app.ts
import { serveStatic } from '@hono/node-server/serve-static';

// After all /api/* routes:
// Static assets (JS, CSS, images from Vite build)
app.use('/assets/*', serveStatic({ root: './public' }));
// SPA fallback: all non-API routes serve index.html
app.get('*', serveStatic({ root: './public', path: 'index.html' }));
```

### Drag-and-Drop Slide Grid

```vue
<!-- SlideGrid.vue -->
<template>
  <VueDraggable
    v-model="slides"
    :animation="200"
    class="grid grid-cols-4 gap-4"
    @update="onReorder"
  >
    <SlideCard
      v-for="slide in slides"
      :key="slide.id"
      :slide="slide"
      @click="$emit('select', slide)"
    />
  </VueDraggable>
</template>

<script setup lang="ts">
import { VueDraggable } from 'vue-draggable-plus';
import SlideCard from './SlideCard.vue';

const slides = defineModel<SlideRow[]>('slides', { required: true });
const emit = defineEmits<{ select: [slide: SlideRow]; reorder: [ids: string[]] }>();

function onReorder() {
  emit('reorder', slides.value.map(s => s.id));
}
</script>
```

### CodeMirror Markdown Editor

```vue
<!-- MarkdownEditor.vue -->
<template>
  <Codemirror
    v-model="content"
    :extensions="extensions"
    :style="{ height: '400px' }"
    @update="onUpdate"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import Codemirror from 'vue-codemirror6';
import { markdown } from '@codemirror/lang-markdown';
import { yamlFrontmatter } from '@codemirror/lang-yaml';

const props = defineProps<{ modelValue: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const content = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
});

// YAML frontmatter wraps markdown for proper Slidev frontmatter highlighting
const extensions = [yamlFrontmatter({ content: markdown() })];

function onUpdate(value: string) {
  emit('update:modelValue', value);
}
</script>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| vue-draggable-next | vue-draggable-plus | 2023-2024 | Better TypeScript support, active maintenance, flexible API |
| CodeMirror 5 wrappers | CodeMirror 6 (vue-codemirror6) | 2022-2024 | Modern architecture, smaller bundles, better extensibility |
| TailwindCSS for utility CSS | UnoCSS preset-wind3 | 2023-ongoing | Faster JIT, Tailwind compatibility, no PostCSS dependency |
| Separate ports for API + dashboard | Hono serves both | Current best practice | Single process, simpler deployment, no CORS in production |

**Deprecated/outdated:**
- `vuedraggable` (v2): Not maintained for Vue 3; replaced by vue-draggable-plus
- `codemirror-editor-vue3`: Based on CodeMirror 5; use vue-codemirror6 for CM6
- `@vue/composition-api`: Unnecessary in Vue 3; native Composition API

## Open Questions

1. **Slide Thumbnail Generation**
   - What we know: UI-01 calls for "thumbnails" in the card grid. Slidev renders slides as full HTML pages; there is no server-side thumbnail generation in the current stack.
   - What's unclear: Whether thumbnails should be screenshots (Playwright-generated), placeholder images, or simplified HTML previews.
   - Recommendation: Use text-based preview cards for MVP (first line of Markdown content as card subtitle, slide position number, template name if applicable). Thumbnail screenshots can be a v2 feature requiring Playwright integration. This matches the "agent creates, human tweaks" model where visual fidelity is in the Slidev viewer, not the dashboard.

2. **Dashboard Dev Workflow**
   - What we know: The server runs on port 3100. Vite dev server would run on 5173.
   - What's unclear: Whether to always proxy or to support standalone dashboard development.
   - Recommendation: Vite proxy to port 3100 during development. Add `pnpm dev` script to dashboard package. Server must be running separately. Document this in the plan.

3. **Build Integration**
   - What we know: Dashboard Vite build outputs to `packages/server/public/`.
   - What's unclear: Whether to add a pre-start build step or rely on manual builds.
   - Recommendation: Add `pnpm build:dashboard` to root package.json that builds the dashboard. The server starts and serves whatever is in `public/`. Development uses Vite dev server directly.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 3.x (existing) |
| Config file | `/vitest.config.ts` (root workspace config) |
| Quick run command | `pnpm vitest run packages/dashboard/src` |
| Full suite command | `pnpm test` (runs all 273+ tests) |

### Phase Requirements --> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| UI-01 | Dashboard loads, fetches presentations, renders card grid | unit | `pnpm vitest run packages/dashboard/src/__tests__/DashboardView.test.ts -x` | -- Wave 0 |
| UI-01 | Search filters presentations | unit | `pnpm vitest run packages/dashboard/src/__tests__/DashboardView.test.ts -x` | -- Wave 0 |
| UI-02 | Drag-and-drop emits reorder event with correct slide ID order | unit | `pnpm vitest run packages/dashboard/src/__tests__/SlideGrid.test.ts -x` | -- Wave 0 |
| UI-02 | Reorder calls PUT /api/presentations/:id/slides/reorder | unit | `pnpm vitest run packages/dashboard/src/__tests__/useSlides.test.ts -x` | -- Wave 0 |
| UI-03 | Template browser lists templates by category | unit | `pnpm vitest run packages/dashboard/src/__tests__/TemplateBrowser.test.ts -x` | -- Wave 0 |
| UI-03 | Component browser searches components | unit | `pnpm vitest run packages/dashboard/src/__tests__/ComponentBrowser.test.ts -x` | -- Wave 0 |
| UI-04 | Markdown editor renders with CodeMirror, emits content changes | unit | `pnpm vitest run packages/dashboard/src/__tests__/MarkdownEditor.test.ts -x` | -- Wave 0 |
| UI-05 | Template-based slide shows parameter form | unit | `pnpm vitest run packages/dashboard/src/__tests__/TemplateParamForm.test.ts -x` | -- Wave 0 |
| UI-05 | Parameter form toggles to raw Markdown mode | unit | `pnpm vitest run packages/dashboard/src/__tests__/TemplateParamForm.test.ts -x` | -- Wave 0 |
| API | API client unwraps envelope correctly, handles errors | unit | `pnpm vitest run packages/dashboard/src/__tests__/client.test.ts -x` | -- Wave 0 |
| WS | WebSocket composable reconnects on close | unit | `pnpm vitest run packages/dashboard/src/__tests__/useWebSocket.test.ts -x` | -- Wave 0 |
| Integration | Hono serves dashboard and falls back to index.html | unit | `pnpm vitest run packages/server/src/__tests__/static-serve.test.ts -x` | -- Wave 0 |

### Sampling Rate

- **Per task commit:** `pnpm vitest run packages/dashboard/src`
- **Per wave merge:** `pnpm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `packages/dashboard/` -- entire package does not exist yet; needs scaffolding (package.json, vite.config.ts, uno.config.ts, tsconfig.json)
- [ ] Vitest config update -- root `vitest.config.ts` include pattern needs `packages/dashboard/src/**/*.test.ts`
- [ ] Vue test utils -- `@vue/test-utils` needed as devDependency for component testing
- [ ] `@vitejs/plugin-vue` -- needed for Vite to process `.vue` SFC files
- [ ] jsdom or happy-dom -- needed as Vitest environment for DOM testing

## Sources

### Primary (HIGH confidence)
- Existing codebase: `packages/server/src/app.ts`, `packages/server/src/routes/*.ts`, `packages/core/src/types.ts` -- verified all API endpoints and data shapes
- Existing codebase: `packages/server/src/ws/index.ts` -- verified WebSocket broadcast pattern and event shapes
- [Hono Node.js docs](https://hono.dev/docs/getting-started/nodejs) -- serveStatic middleware for Node.js
- [UnoCSS preset-wind3 docs](https://unocss.dev/presets/wind3) -- Tailwind-compatible UnoCSS preset
- [vue-draggable-plus API docs](https://vue-draggable-plus.pages.dev/en/api/) -- component API, events, sortable options
- [CodeMirror YAML frontmatter discussion](https://discuss.codemirror.net/t/how-to-integrate-yaml-front-matter-in-codemirror-6-with-markdown/8092) -- yamlFrontmatter wrapping pattern

### Secondary (MEDIUM confidence)
- [vue-codemirror6 npm](https://www.npmjs.com/package/vue-codemirror6) -- CodeMirror 6 Vue 3 wrapper
- [@codemirror/lang-markdown npm](https://www.npmjs.com/package/@codemirror/lang-markdown) -- Markdown language support
- [Vue Router history modes docs](https://router.vuejs.org/guide/essentials/history-mode.html) -- hash vs HTML5 history

### Tertiary (LOW confidence)
- WebSearch results for "Hono SPA fallback" -- pattern of two serveStatic calls (assets + index.html fallback) is described in community discussions but not in official Hono docs. Needs validation during implementation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- all libraries verified via npm, official docs, and community adoption
- Architecture: HIGH -- pattern follows existing monorepo structure exactly (new package in packages/); server integration is straightforward Hono middleware
- Pitfalls: HIGH -- pitfalls 1-4 and 7 are derived from actual codebase patterns (verified by reading source); pitfalls 5-6 are well-documented UnoCSS/Vite issues
- Code examples: MEDIUM -- CodeMirror yamlFrontmatter pattern verified via community discussion; exact vue-codemirror6 API for v-model may need adjustment during implementation

**Research date:** 2026-03-13
**Valid until:** 2026-04-13 (30 days -- stable ecosystem, no breaking changes expected)
