---
phase: 06-dashboard-ui
plan: 02
subsystem: dashboard
tags: [vue3, drag-and-drop, codemirror6, markdown-editor, template-form, vue-draggable-plus]
dependency_graph:
  requires: ["@tedify/dashboard package (06-01)", "@tedify/server HTTP API", "@tedify/server WebSocket"]
  provides: ["SlideGrid with drag-and-drop reorder", "MarkdownEditor with CodeMirror 6", "TemplateParamForm with raw mode toggle", "EmbedBadge", "useSlides composable", "Wired PresentationView"]
  affects: ["packages/dashboard/src/views/PresentationView.vue", "packages/dashboard/src/components/"]
tech_stack:
  added: ["vue-draggable-plus@0.6", "vue-codemirror6@1.4", "codemirror@6", "@codemirror/lang-markdown@6.3", "@codemirror/lang-yaml@6.1"]
  patterns: ["VueDraggable stub for test environment (SortableJS needs DOM)", "vi.mock factory with dynamic import for hoisted mocks", "Two-panel layout with reactive slide selection", "Debounced auto-save (1s) for editor content", "Debounced reorder emit (300ms) for drag-and-drop"]
key_files:
  created:
    - packages/dashboard/src/composables/useSlides.ts
    - packages/dashboard/src/components/SlideGrid.vue
    - packages/dashboard/src/components/SlideCard.vue
    - packages/dashboard/src/components/EmbedBadge.vue
    - packages/dashboard/src/components/MarkdownEditor.vue
    - packages/dashboard/src/components/TemplateParamForm.vue
    - packages/dashboard/src/__tests__/SlideGrid.test.ts
    - packages/dashboard/src/__tests__/MarkdownEditor.test.ts
    - packages/dashboard/src/__tests__/TemplateParamForm.test.ts
  modified:
    - packages/dashboard/package.json
    - packages/dashboard/src/views/PresentationView.vue
    - pnpm-lock.yaml
key_decisions:
  - "VueDraggable must be stubbed in tests because SortableJS requires real DOM -- defineComponent stub renders slot content directly"
  - "vi.mock factory for vue-codemirror6 uses dynamic import to avoid hoisting issues with top-level variable references"
  - "yamlFrontmatter wraps markdown() extension for YAML frontmatter highlighting in Slidev slide content"
  - "TemplateParamForm uses slot for raw mode so PresentationView controls the MarkdownEditor instance"
patterns_established:
  - "VueDraggable stub pattern: defineComponent that iterates modelValue and renders #item slot for each element"
  - "CodeMirror mock pattern: async vi.mock factory with dynamic import to avoid hoisting issues"
  - "Two-panel editing: left grid (2/3) + right editor sidebar (1/3) with reactive selection"
requirements_completed: [UI-02, UI-04, UI-05]
metrics:
  duration: 5min
  completed: "2026-03-14T04:46:09Z"
  tasks: 2
  files_created: 9
  files_modified: 3
  tests_added: 11
  total_tests: 299
---

# Phase 6 Plan 02: Presentation Detail View with Drag-and-Drop, Markdown Editor, and Template Form Summary

Drag-and-drop slide grid via vue-draggable-plus, CodeMirror 6 Markdown editor with YAML frontmatter highlighting, and dynamic template parameter form with raw mode toggle -- wired into a two-panel PresentationView.

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-14T04:41:05Z
- **Completed:** 2026-03-14T04:46:09Z
- **Tasks:** 2
- **Files created/modified:** 12

## Task Results

| Task | Name | Commit | Tests |
|------|------|--------|-------|
| 1 | SlideGrid, SlideCard, EmbedBadge, useSlides composable | d99b3ac | 5 |
| 2 | MarkdownEditor, TemplateParamForm, wire PresentationView | 2e784cb | 6 |

## What Was Built

### Task 1: Slide Grid & Composable
- **useSlides composable** -- reactive `slides`, `loading`, `selectedSlide` refs; `fetchSlides`, `reorder`, `selectSlide`, `updateSlideContent`, `deselectSlide` operations; WebSocket event listener for live sync
- **EmbedBadge** -- green pill badge with icon indicating Google Slides embed
- **SlideCard** -- card with position number, title (or "Untitled slide"), layout badge, template indicator, embed badge; emits `select` on click
- **SlideGrid** -- VueDraggable wrapper with responsive grid (2/3/4 columns), 300ms debounced reorder emit, local copy of slides synced from props via watch

### Task 2: Editor Components & PresentationView
- **MarkdownEditor** -- CodeMirror 6 wrapper using `vue-codemirror6` with `yamlFrontmatter({ content: markdown() })` extension for Slidev frontmatter; v-model support via computed getter/setter
- **TemplateParamForm** -- dynamic form rendering string/number/boolean inputs from `TemplateParameter[]`; default value initialization; raw mode toggle that hides form and shows slot content (for MarkdownEditor); Apply Template button emitting values
- **PresentationView** -- replaces stub with full two-panel layout:
  - Left (2/3): SlideGrid with drag-and-drop reorder → calls `useSlides().reorder()`
  - Right (1/3): Editor sidebar showing on slide selection -- MarkdownEditor for native slides, TemplateParamForm+MarkdownEditor for template slides
  - Auto-save with 1-second debounce on content changes
  - Template loading via `apiGet('/templates/' + templateId)` with JSON.parse for parameters
  - Back link to dashboard, presentation title/description header

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Stubbed VueDraggable for test environment**
- **Found during:** Task 1
- **Issue:** VueDraggable depends on SortableJS which requires real DOM; happy-dom doesn't support the DOM manipulation needed, so all SlideCard children failed to render (wrapper.text() was empty)
- **Fix:** Created a `vi.mock('vue-draggable-plus')` stub that renders a div iterating `modelValue` and calling the `#item` scoped slot for each element
- **Files modified:** `packages/dashboard/src/__tests__/SlideGrid.test.ts`
- **Commit:** d99b3ac

**2. [Rule 1 - Bug] Fixed vi.mock hoisting issue in MarkdownEditor test**
- **Found during:** Task 2
- **Issue:** `vi.mock` factories are hoisted to top of file; referencing `CodeMirrorStub` defined at module level caused `ReferenceError: Cannot access 'CodeMirrorStub' before initialization`
- **Fix:** Used async vi.mock factory with `await import('vue')` inside the factory to define the stub component inline
- **Files modified:** `packages/dashboard/src/__tests__/MarkdownEditor.test.ts`
- **Commit:** 2e784cb

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both fixes were necessary for test infrastructure compatibility. No scope creep.

## Verification Results

1. `pnpm vitest run packages/dashboard/src/__tests__/` -- 26 tests pass (9 existing + 5 SlideGrid + 2 MarkdownEditor + 4 TemplateParamForm + 6 browser tests)
2. `pnpm vitest run` -- 299 tests pass (282 existing + 17 new)
3. SlideGrid renders draggable slide cards with position, title, template, and embed indicators
4. MarkdownEditor wraps CodeMirror 6 with YAML frontmatter highlighting
5. TemplateParamForm generates form fields from parameter definitions with raw mode toggle
6. PresentationView wires grid, editor, and param form in two-panel layout

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- PresentationView fully functional with slide grid, editor, and template form
- Plan 06-03 (TemplateBrowser + ComponentBrowser) can proceed using the existing composable patterns
- All 299 tests passing

---
*Phase: 06-dashboard-ui*
*Completed: 2026-03-14*
