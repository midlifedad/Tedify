# Phase 4: Template System & Component Registry - Research

**Researched:** 2026-03-13
**Domain:** Parameterized template engine, component registry with curated library, CLI/MCP extension
**Confidence:** HIGH

## Summary

Phase 4 adds two major subsystems to @tedify/core: a parameterized template engine (TMPL-01 through TMPL-05) and a component registry (COMP-01 through COMP-05), then exposes both via CLI commands (CLI-03) and MCP tools (MCP-02, MCP-03). The schema tables (`templates` and `components`) already exist from Phase 1. The CLI uses Commander.js modular `.addCommand()` registration and the MCP server uses `registerTool()` pattern -- both are designed for extension without merge conflicts.

The template system uses `<<param>>` delimiters (not `{{ }}`) to avoid Vue collision (Pitfall #3, decided and documented). Template application is a string-replace operation at slide creation time: read template markdown, replace `<<param>>` tokens with user-provided values, create a standard slide with the rendered content. Templates are metadata in the DB, not executable code.

The component registry is a catalog system -- it records what components exist, their parameters, dependencies, and example usage. It does NOT install Vue component source files or manage npm packages at the @tedify/core level. Component "installation" (COMP-05) means running `pnpm add` for the component's dependencies in the presentation project. The curated starter set (20-30 components) ships as seed data in the templates/components tables, not as actual Vue files.

**Primary recommendation:** Implement templates and components as pure CRUD + seed data in @tedify/core, then extend CLI with `tedify template` and `tedify component` noun commands, and MCP with 4-5 new tools (list_templates, apply_template, list_components, search_components, get_component). Keep total MCP tools under 15 to avoid LLM confusion.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| TMPL-01 | Create parameterized slide templates with typed parameter definitions | Template CRUD operations in @tedify/core; parameters stored as JSON in `templates.parameters` column; `<<param>>` delimiter system |
| TMPL-02 | List and browse available templates by category | `listTemplates(db, category?)` operation with optional category filter; existing Drizzle query patterns from presentations.ts |
| TMPL-03 | Apply a template with parameter values to create a new slide | `applyTemplate(db, storage, templateId, presentationId, params)` operation; string-replace `<<param>>` tokens then call `createSlide` |
| TMPL-04 | Template parameters use `<<param>>` delimiters (not `{{ }}`) | Regex pattern `/<<(\w+)>>/g`; validated in PITFALLS.md #3; decided in STATE.md |
| TMPL-05 | 10+ built-in templates ship with MVP | Seed data array in @tedify/core; inserted on first DB init or via seed function; covers title, two-column, browser-frame, quote, code, image, comparison, section-header, thank-you, stats |
| COMP-01 | Register a component with name, slug, category, parameters, dependencies, and example usage | Component CRUD operations; schema columns already defined; slug uniqueness enforced by DB constraint |
| COMP-02 | Search components by keyword and browse by category | `searchComponents(db, query)` with ILIKE on name+description; `listComponents(db, category?)` with optional filter |
| COMP-03 | View component details including parameter definitions and example usage | `getComponent(db, slug)` operation returning full row including parsed parameters JSON and exampleUsage markdown |
| COMP-04 | 20-30 curated starter components ship with MVP | Seed data array; registry entries (not actual Vue files); categorized across backgrounds, text-animations, 3d, data-viz, interactive, layout |
| COMP-05 | Install a component's dependencies into the presentation project | `installComponent(storage, presId, component)` runs `pnpm add` for dependencies listed in component.dependencies JSON |
| CLI-03 | CLI covers template and component operations | `tedify template list/get/create/apply` + `tedify component list/search/get/register` commands following existing Commander.js pattern |
| MCP-02 | Agent can discover and apply templates via MCP tool calls | `list_templates` and `apply_template` MCP tools using `registerTool()` pattern |
| MCP-03 | Agent can search and query components via MCP tool calls | `list_components`, `search_components`, `get_component` MCP tools |
</phase_requirements>

## Standard Stack

### Core (already in use)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| drizzle-orm | ^0.45.0 | ORM for template/component queries | Already used for presentations/slides; same DI pattern |
| @electric-sql/pglite | ^0.2.0 | In-memory Postgres for local mode | Already the DB engine; no new deps needed |
| zod | ^3.25.0 | MCP tool schema validation | Already used in @tedify/mcp for all tools |
| commander | ^14.0.0 | CLI command registration | Already used in @tedify/cli |
| hono | ^4.12.0 | HTTP API routes | Already used in @tedify/server |

### Supporting (no new packages needed)
This phase requires NO new npm dependencies. All operations are CRUD + string manipulation using the existing stack. The template parameter substitution is a simple regex replace. Component dependency installation shells out to `pnpm add` via `child_process.execSync`.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Simple `<<param>>` regex | Handlebars/Mustache templating engine | Overkill for simple param substitution; adds dep; Handlebars `{{ }}` collides with Vue anyway |
| JSON string for parameters column | JSONB Postgres column type | Drizzle pgTable supports jsonb(), but JSON-as-text is simpler, already used for componentIds column, and PGLite jsonb support is less tested |
| Seed data in code | Migration SQL file | Code-based seed is more maintainable, type-safe, and testable; SQL seeds are fragile |

## Architecture Patterns

### Recommended Project Structure (additions to existing)
```
packages/core/src/
├── operations/
│   ├── presentations.ts     # existing
│   ├── slides.ts            # existing
│   ├── templates.ts         # NEW: template CRUD + apply
│   └── components.ts        # NEW: component CRUD + search + install
├── seed/
│   ├── templates.ts         # NEW: 10+ built-in template definitions
│   └── components.ts        # NEW: 20-30 curated component definitions
├── types.ts                 # ADD: Template and Component types
└── index.ts                 # ADD: export new operations

packages/cli/src/
├── commands/
│   ├── template.ts          # NEW: tedify template list/get/create/apply
│   └── component.ts         # NEW: tedify component list/search/get/register
└── index.ts                 # ADD: register new commands

packages/mcp/src/
├── tools/
│   ├── template.ts          # NEW: list_templates, apply_template
│   └── component.ts         # NEW: list_components, search_components, get_component
└── tools/index.ts           # ADD: export new registrations

packages/server/src/
├── routes/
│   ├── templates.ts         # NEW: template REST endpoints
│   └── components.ts        # NEW: component REST endpoints
└── routes/index.ts          # ADD: export new routes
```

### Pattern 1: Template Parameter System
**What:** Templates store markdown with `<<param>>` placeholders. Parameters are defined as a JSON array in the `parameters` column with name, type, description, and default value. Application is a pure string-replace operation.
**When to use:** Any template creation or application.
**Example:**
```typescript
// Template parameter definition (stored as JSON in templates.parameters)
interface TemplateParameter {
  name: string;           // e.g., "title"
  type: 'string' | 'number' | 'boolean';
  description: string;    // e.g., "Main slide title"
  required: boolean;
  defaultValue?: string;
}

// Template application: simple regex replace
function renderTemplate(
  markdownTemplate: string,
  params: Record<string, string>
): string {
  return markdownTemplate.replace(/<<(\w+)>>/g, (match, paramName) => {
    return params[paramName] ?? match; // Keep unresolved params as-is
  });
}

// Example template markdown:
// ---
// layout: two-cols
// ---
// # <<title>>
//
// ::left::
// <<leftContent>>
//
// ::right::
// <<rightContent>>
```

### Pattern 2: Dependency Injection (existing, follow exactly)
**What:** All operations accept `(db, storage, ...)` as first arguments. No globals.
**When to use:** Every new operation function in templates.ts and components.ts.
**Example:**
```typescript
// Source: existing pattern from packages/core/src/operations/presentations.ts
export async function listTemplates(
  db: Database,
  category?: string
): Promise<TemplateRow[]> {
  const conditions = category
    ? eq(templates.category, category)
    : undefined;

  return db
    .select()
    .from(templates)
    .where(conditions)
    .orderBy(asc(templates.name));
}
```

### Pattern 3: Seed Data as TypeScript Arrays
**What:** Built-in templates and components are defined as typed arrays in seed files, inserted into the database during initialization.
**When to use:** TMPL-05 (10+ templates) and COMP-04 (20-30 components).
**Example:**
```typescript
// packages/core/src/seed/templates.ts
import type { CreateTemplateInput } from '../types';

export const BUILT_IN_TEMPLATES: CreateTemplateInput[] = [
  {
    name: 'Title Slide',
    category: 'intro',
    description: 'Centered title with subtitle',
    layout: 'cover',
    markdownTemplate: '# <<title>>\n\n<<subtitle>>',
    parameters: [
      { name: 'title', type: 'string', description: 'Main title', required: true },
      { name: 'subtitle', type: 'string', description: 'Subtitle text', required: false, defaultValue: '' },
    ],
  },
  // ... 10+ more
];
```

### Pattern 4: CLI Noun-Verb Commands (existing, follow exactly)
**What:** Each domain gets a Commander.js subcommand group with verb actions.
**When to use:** CLI-03 template and component commands.
**Example:**
```typescript
// Source: existing pattern from packages/cli/src/commands/presentation.ts
export function createTemplateCommand(): Command {
  const cmd = new Command('template')
    .description('Manage slide templates');

  cmd.command('list')
    .description('List available templates')
    .option('--category <category>', 'Filter by category')
    .action(async (opts, command) => {
      // ... getContext(), call operation, formatOutput()
    });

  cmd.command('apply')
    .description('Apply a template to create a new slide')
    .requiredOption('--template-id <id>', 'Template UUID')
    .requiredOption('--presentation-id <id>', 'Presentation UUID')
    .option('--param <key=value...>', 'Template parameters')
    .action(async (opts, command) => {
      // ... parse key=value params, call applyTemplate()
    });

  return cmd;
}
```

### Pattern 5: MCP Tool Registration (existing, follow exactly)
**What:** Tool group registered via `registerXTools(server, db, storage)` function.
**When to use:** MCP-02 and MCP-03 tool extensions.
**Example:**
```typescript
// Source: existing pattern from packages/mcp/src/tools/presentation.ts
export function registerTemplateTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'list_templates',
    {
      description: 'List available slide templates, optionally filtered by category',
      inputSchema: {
        category: z.string().optional().describe('Filter by category (e.g., intro, content, closing)'),
      },
    },
    async (args) => {
      const result = await listTemplates(db, args.category);
      return jsonContent(result);
    },
  );
  // ... apply_template, etc.
}
```

### Anti-Patterns to Avoid
- **Do NOT store Vue component source code in the DB.** The component registry is a catalog (metadata). Actual Vue files go in the presentation's `components/` directory via Slidev auto-import.
- **Do NOT use `{{ }}` anywhere in template markdown.** Vue will interpret it. Use `<<param>>` exclusively.
- **Do NOT create separate packages** for templates/components. They are operations in @tedify/core, like presentations and slides.
- **Do NOT add more than 5 MCP tools in this phase.** Current count is 10; adding 5 brings it to 15 which is the practical ceiling before LLM confusion (Pitfall #8).
- **Do NOT install npm dependencies automatically.** COMP-05 should provide an explicit `install` command, not silently install packages.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Template parameter parsing | Custom parser with AST | Simple regex `/<<(\w+)>>/g` | Parameters are simple name substitution, not a language. Regex is sufficient, tested, and zero-dependency. |
| JSON parameter validation | Custom validation logic | Zod schema for parameter definitions | Already in the stack; provides typed parsing of JSON strings from DB |
| CLI argument parsing | Custom flag parsing | Commander.js `.option()` with `<key=value...>` variadic | Commander handles multi-value params natively |
| Category enumeration | Hard-coded category lists | Query distinct categories from DB | Categories are data, not code. New categories added by inserting templates/components. |
| Slug generation | Custom slugify | Existing `slugify()` from presentations.ts | Already proven in the codebase; extract to shared util |

**Key insight:** Templates and components are fundamentally CRUD operations on metadata tables that already exist. The complexity is in the curated seed data (getting 10+ templates and 20-30 components right), not in the code.

## Common Pitfalls

### Pitfall 1: Unresolved `<<param>>` Tokens Reaching Slidev
**What goes wrong:** A template is applied with missing required parameters, leaving `<<title>>` literally in the generated markdown. Vue does not error on this (it is not `{{ }}`), but the literal `<<title>>` text appears in the rendered slide.
**Why it happens:** No validation that all required parameters have values before creating the slide.
**How to avoid:** The `applyTemplate` operation MUST validate all required parameters are provided before rendering. Return a clear error listing missing params.
**Warning signs:** Slides showing `<<paramName>>` text instead of actual content.

### Pitfall 2: Template `apply` Not Triggering Manifest Regeneration
**What goes wrong:** Applying a template creates a new slide (structural change) but the manifest is not regenerated. The new slide does not appear in the browser until manual regeneration.
**Why it happens:** `applyTemplate` calls `createSlide` internally, but the manifest regeneration might be skipped if the caller assumes `createSlide` handles it.
**How to avoid:** `applyTemplate` at the CLI and MCP layers must follow the same pattern as `create_slide` -- call `generateManifest` after slide creation. The @tedify/core `applyTemplate` function itself should NOT regenerate (following the existing convention where core operations don't trigger side effects; callers do).
**Warning signs:** New template-based slides not appearing in browser.

### Pitfall 3: Component Dependency Conflicts with Slidev (Pitfall #12 from PITFALLS.md)
**What goes wrong:** A curated component lists `three@0.170` as a dependency, but Slidev or another component requires `three@0.160`. `pnpm add` creates a version conflict.
**Why it happens:** The component registry does not validate dependencies against the presentation's existing `node_modules`.
**How to avoid:** For the curated starter set: manually verify each dependency does not conflict with Slidev ~52.12.0. For user-registered components: warn but do not block -- dependency conflicts are the user's responsibility.
**Warning signs:** Vite build errors after component installation.

### Pitfall 4: Inspira UI Components and UnoCSS Compatibility (Pitfall #5 from PITFALLS.md)
**What goes wrong:** Curated components from Inspira UI use TailwindCSS v4 classes or plugins that UnoCSS preset-wind3 does not support (e.g., OkLCH colors, `tailwindcss-animate` plugin).
**Why it happens:** Slidev uses UnoCSS with `@unocss/preset-wind3` (Tailwind 3 compatible). Inspira UI targets TailwindCSS v4. The class names overlap but behaviors differ.
**How to avoid:** The curated component set must only include components verified to work with UnoCSS preset-wind3. Component `exampleUsage` markdown should use UnoCSS-compatible classes. Components requiring TailwindCSS-specific features must be adapted or excluded.
**Warning signs:** Components rendering without styles, missing animations, layout breakage.

### Pitfall 5: MCP Tool Count Exceeding LLM Comfort Zone
**What goes wrong:** Adding too many template/component tools pushes total MCP tool count above 15, causing the LLM to select wrong tools or hallucinate parameters.
**Why it happens:** Natural tendency to expose every operation as a tool.
**How to avoid:** Add exactly 5 new tools: `list_templates`, `apply_template`, `list_components`, `search_components`, `get_component`. Do NOT add `create_template`, `update_template`, `delete_template`, `register_component`, `install_component` as MCP tools -- those are CLI-only operations (agents create content via templates, not templates themselves).
**Warning signs:** Agent calling `list_templates` when it means `list_presentations`, or passing wrong parameter shapes.

## Code Examples

Verified patterns from the existing codebase:

### Template CRUD Operations
```typescript
// packages/core/src/operations/templates.ts
// Follows exact DI pattern from presentations.ts

import { eq, ilike, asc } from 'drizzle-orm';
import { templates } from '../db/schema';
import type { Database } from '../db/connection';
import type { CreateTemplateInput, TemplateRow } from '../types';

export async function createTemplate(
  db: Database,
  input: CreateTemplateInput
): Promise<TemplateRow> {
  const [row] = await db
    .insert(templates)
    .values({
      name: input.name,
      category: input.category ?? null,
      description: input.description ?? null,
      layout: input.layout ?? null,
      markdownTemplate: input.markdownTemplate,
      parameters: input.parameters ? JSON.stringify(input.parameters) : null,
      componentIds: input.componentIds ? JSON.stringify(input.componentIds) : null,
    })
    .returning();
  return row;
}

export async function listTemplates(
  db: Database,
  category?: string
): Promise<TemplateRow[]> {
  if (category) {
    return db.select().from(templates)
      .where(eq(templates.category, category))
      .orderBy(asc(templates.name));
  }
  return db.select().from(templates).orderBy(asc(templates.name));
}
```

### Template Application (core logic)
```typescript
// packages/core/src/operations/templates.ts

import { createSlide } from './slides';
import type { StorageAdapter } from '../storage/adapter';

export async function applyTemplate(
  db: Database,
  storage: StorageAdapter,
  templateId: string,
  presentationId: string,
  params: Record<string, string>,
  options?: { position?: number; title?: string }
): Promise<SlideRow> {
  // 1. Get template
  const template = await getTemplate(db, templateId);
  if (!template) throw new Error(`Template not found: ${templateId}`);

  // 2. Parse parameter definitions
  const paramDefs: TemplateParameter[] = template.parameters
    ? JSON.parse(template.parameters)
    : [];

  // 3. Validate required params
  const missing = paramDefs
    .filter(p => p.required && !(p.name in params))
    .map(p => p.name);
  if (missing.length > 0) {
    throw new Error(`Missing required parameters: ${missing.join(', ')}`);
  }

  // 4. Build full params with defaults
  const fullParams: Record<string, string> = {};
  for (const def of paramDefs) {
    fullParams[def.name] = params[def.name] ?? def.defaultValue ?? '';
  }

  // 5. Render template
  const content = template.markdownTemplate.replace(
    /<<(\w+)>>/g,
    (match, name) => fullParams[name] ?? match
  );

  // 6. Create slide with rendered content
  return createSlide(db, storage, {
    presentationId,
    content,
    title: options?.title ?? template.name,
    layout: template.layout ?? undefined,
    position: options?.position,
  });
}
```

### Component Search Operation
```typescript
// packages/core/src/operations/components.ts

import { eq, ilike, or, asc } from 'drizzle-orm';
import { components } from '../db/schema';

export async function searchComponents(
  db: Database,
  query: string
): Promise<ComponentRow[]> {
  return db
    .select()
    .from(components)
    .where(
      or(
        ilike(components.name, `%${query}%`),
        ilike(components.description, `%${query}%`)
      )
    )
    .orderBy(asc(components.name));
}

export async function listComponents(
  db: Database,
  category?: string
): Promise<ComponentRow[]> {
  if (category) {
    return db.select().from(components)
      .where(eq(components.category, category))
      .orderBy(asc(components.name));
  }
  return db.select().from(components).orderBy(asc(components.name));
}
```

### HTTP API Route Registration
```typescript
// packages/server/src/routes/templates.ts
// Follows exact pattern from routes/presentations.ts

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import { listTemplates, getTemplate, applyTemplate, generateManifest } from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function templateRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  app.get('/', async (c) => {
    const category = c.req.query('category');
    const result = await listTemplates(db, category || undefined);
    return c.json({ ok: true, data: result });
  });

  app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const result = await getTemplate(db, id);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    return c.json({ ok: true, data: result });
  });

  app.post('/:id/apply', async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json();
    const result = await applyTemplate(db, storage, id, body.presentationId, body.params, body.options);
    await generateManifest(db, storage, body.presentationId);
    broadcast('slide:created', { slideId: result.id, presentationId: body.presentationId });
    return c.json({ ok: true, data: result }, 201);
  });

  return app;
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `{{ }}` template delimiters | `<<param>>` delimiters | Decided pre-Phase 1 (PITFALLS.md #3) | Avoids Vue collision; all template content is safe for Slidev rendering |
| Inspira UI copy-paste with TailwindCSS | UnoCSS preset-wind3 compatible components only | Architectural constraint (REQUIREMENTS.md) | Must manually verify each curated component works with UnoCSS |
| Component "installation" = npm package | Component = registry entry + dependency list | Tedify design decision | Components are metadata; actual Vue files are in presentation's `components/` dir |

**Deprecated/outdated:**
- `{{ }}` for template params: CANNOT be used -- Vue interprets these as reactive bindings (verified: PITFALLS.md #3)
- TailwindCSS in Slidev: NOT supported -- Slidev bundles UnoCSS, installing TailwindCSS separately causes conflicts (verified: GitHub issue #2143, Slidev docs)

## Built-in Template Catalog (TMPL-05)

The following 12 templates should ship as seed data. Each has been designed to work with Slidev's built-in layouts and UnoCSS classes.

| # | Name | Category | Layout | Parameters |
|---|------|----------|--------|------------|
| 1 | Title Slide | intro | cover | title, subtitle |
| 2 | Section Header | intro | section | title, subtitle |
| 3 | Two-Column | content | two-cols | title, leftContent, rightContent |
| 4 | Two-Column with Headers | content | two-cols-header | title, leftHeader, leftContent, rightHeader, rightContent |
| 5 | Image Left | content | image-left | title, content, image (URL) |
| 6 | Image Right | content | image-right | title, content, image (URL) |
| 7 | Quote | content | quote | quote, author, source |
| 8 | Code Slide | content | default | title, language, code, notes |
| 9 | Comparison | content | two-cols | title, beforeTitle, beforeContent, afterTitle, afterContent |
| 10 | Stats / Key Numbers | content | default | title, stat1Label, stat1Value, stat2Label, stat2Value, stat3Label, stat3Value |
| 11 | Browser Frame | content | default | title, url, content (rendered inside a browser-chrome div) |
| 12 | Thank You / Closing | closing | center | title, message, contactInfo |

## Curated Component Catalog (COMP-04)

25 components across 6 categories. Each entry is a registry record with name, slug, category, vueComponent tag, parameters, dependencies, and example usage.

**IMPORTANT:** These are registry entries only. The actual Vue component source files must be placed in the presentation's `components/` directory by the user (or via a future install workflow). The registry tells agents what components exist and how to use them.

| # | Name | Slug | Category | Vue Component | Key Dependencies |
|---|------|------|----------|---------------|-----------------|
| 1 | Aurora Background | aurora-background | backgrounds | `<AuroraBackground>` | none (CSS-only) |
| 2 | Particle Background | particle-background | backgrounds | `<ParticleBackground>` | none (CSS/canvas) |
| 3 | Gradient Mesh | gradient-mesh | backgrounds | `<GradientMesh>` | none (CSS-only) |
| 4 | Flickering Grid | flickering-grid | backgrounds | `<FlickeringGrid>` | none (CSS/canvas) |
| 5 | Starfield | starfield | backgrounds | `<Starfield>` | none (CSS/canvas) |
| 6 | Text Reveal | text-reveal | text-animations | `<TextReveal>` | motion-v |
| 7 | Typewriter Effect | typewriter-effect | text-animations | `<TypewriterEffect>` | none |
| 8 | Blur Reveal Text | blur-reveal-text | text-animations | `<BlurRevealText>` | motion-v |
| 9 | Number Ticker | number-ticker | text-animations | `<NumberTicker>` | motion-v |
| 10 | Colorful Text | colorful-text | text-animations | `<ColorfulText>` | none (CSS-only) |
| 11 | 3D Globe | globe-3d | 3d | `<Globe3D>` | three, @vueuse/core |
| 12 | 3D Card Effect | card-3d-effect | 3d | `<Card3DEffect>` | none (CSS transforms) |
| 13 | 3D Carousel | carousel-3d | 3d | `<Carousel3D>` | none (CSS transforms) |
| 14 | Bar Chart | bar-chart | data-viz | `<BarChart>` | chart.js, vue-chartjs |
| 15 | Line Chart | line-chart | data-viz | `<LineChart>` | chart.js, vue-chartjs |
| 16 | Pie Chart | pie-chart | data-viz | `<PieChart>` | chart.js, vue-chartjs |
| 17 | Stat Counter | stat-counter | data-viz | `<StatCounter>` | motion-v |
| 18 | Progress Ring | progress-ring | data-viz | `<ProgressRing>` | none (SVG) |
| 19 | Click Counter | click-counter | interactive | `<ClickCounter>` | none |
| 20 | Poll / Vote | poll-vote | interactive | `<PollVote>` | none |
| 21 | Tabs Panel | tabs-panel | interactive | `<TabsPanel>` | none |
| 22 | QR Code | qr-code | interactive | `<QRCode>` | qrcode |
| 23 | Browser Frame | browser-frame | layout | `<BrowserFrame>` | none (CSS-only) |
| 24 | Phone Frame | phone-frame | layout | `<PhoneFrame>` | none (CSS-only) |
| 25 | Bento Grid | bento-grid | layout | `<BentoGrid>` | none (CSS grid) |

**Design principles for the curated set:**
1. Prefer CSS-only or minimal-dependency components (reduces conflict risk)
2. Every component must work with UnoCSS preset-wind3 (no TailwindCSS v4 features)
3. Each component includes `exampleUsage` markdown showing how to use it in a slide
4. Components with npm dependencies explicitly list them (users install manually via COMP-05)

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^3.0.0 |
| Config file | `/vitest.config.ts` (workspace root) |
| Quick run command | `pnpm test -- --reporter=verbose` |
| Full suite command | `pnpm test` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TMPL-01 | Create template with parameters | unit | `pnpm test -- packages/core/src/operations/__tests__/templates.test.ts -t "createTemplate"` | Wave 0 |
| TMPL-02 | List templates by category | unit | `pnpm test -- packages/core/src/operations/__tests__/templates.test.ts -t "listTemplates"` | Wave 0 |
| TMPL-03 | Apply template creates slide with params | unit | `pnpm test -- packages/core/src/operations/__tests__/templates.test.ts -t "applyTemplate"` | Wave 0 |
| TMPL-04 | `<<param>>` delimiters work correctly | unit | `pnpm test -- packages/core/src/operations/__tests__/templates.test.ts -t "parameter"` | Wave 0 |
| TMPL-05 | Built-in templates seed correctly | unit | `pnpm test -- packages/core/src/seed/__tests__/seed.test.ts -t "templates"` | Wave 0 |
| COMP-01 | Register component with all fields | unit | `pnpm test -- packages/core/src/operations/__tests__/components.test.ts -t "registerComponent"` | Wave 0 |
| COMP-02 | Search and filter components | unit | `pnpm test -- packages/core/src/operations/__tests__/components.test.ts -t "search"` | Wave 0 |
| COMP-03 | Get component with parsed parameters | unit | `pnpm test -- packages/core/src/operations/__tests__/components.test.ts -t "getComponent"` | Wave 0 |
| COMP-04 | Curated components seed correctly | unit | `pnpm test -- packages/core/src/seed/__tests__/seed.test.ts -t "components"` | Wave 0 |
| COMP-05 | Install component dependencies | unit | `pnpm test -- packages/core/src/operations/__tests__/components.test.ts -t "install"` | Wave 0 |
| CLI-03 | CLI template/component commands | integration | `pnpm test -- packages/cli/src/__tests__/template-commands.test.ts` | Wave 0 |
| MCP-02 | MCP template tools | integration | `pnpm test -- packages/mcp/src/__tests__/template-tools.test.ts` | Wave 0 |
| MCP-03 | MCP component tools | integration | `pnpm test -- packages/mcp/src/__tests__/component-tools.test.ts` | Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm test -- --reporter=verbose`
- **Per wave merge:** `pnpm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/core/src/operations/__tests__/templates.test.ts` -- covers TMPL-01 through TMPL-04
- [ ] `packages/core/src/operations/__tests__/components.test.ts` -- covers COMP-01 through COMP-03, COMP-05
- [ ] `packages/core/src/seed/__tests__/seed.test.ts` -- covers TMPL-05, COMP-04
- [ ] `packages/cli/src/__tests__/template-commands.test.ts` -- covers CLI-03 (template)
- [ ] `packages/cli/src/__tests__/component-commands.test.ts` -- covers CLI-03 (component)
- [ ] `packages/mcp/src/__tests__/template-tools.test.ts` -- covers MCP-02
- [ ] `packages/mcp/src/__tests__/component-tools.test.ts` -- covers MCP-03

## Open Questions

1. **Component `exampleUsage` format: raw markdown or structured?**
   - What we know: The DB column is `text` (freeform). Components need usage examples for agents.
   - What's unclear: Should example usage be a complete slide markdown (with frontmatter) or just the component tag with props?
   - Recommendation: Use complete slide markdown. This gives agents a copy-paste-ready example they can use with `create_slide`.

2. **Seed data insertion timing**
   - What we know: DB is created via `pushSchema()` in tests and `drizzle-kit push` in production.
   - What's unclear: When should built-in templates/components be seeded? On every startup? Only on empty DB?
   - Recommendation: Create a `seedBuiltins(db)` function that checks if templates exist first (idempotent). Call it from CLI `db-init` equivalent and from test setup.

3. **COMP-05 `installComponent` implementation scope**
   - What we know: Component dependencies need to be installable into the presentation project.
   - What's unclear: Should install be a CLI-only operation, or also available via MCP/HTTP API? Running `pnpm add` requires shell access.
   - Recommendation: CLI-only for MVP. Agents should not be installing npm packages -- they should tell the user which packages to install. MCP tool `get_component` returns dependency info; installation is a human action.

## Sources

### Primary (HIGH confidence)
- Existing codebase: `packages/core/src/db/schema.ts` -- templates and components tables already defined
- Existing codebase: `packages/core/src/operations/presentations.ts` -- DI pattern reference
- Existing codebase: `packages/mcp/src/tools/presentation.ts` -- registerTool() pattern reference
- Existing codebase: `packages/cli/src/commands/presentation.ts` -- Commander.js command pattern
- Existing codebase: `packages/server/src/routes/presentations.ts` -- Hono route factory pattern
- `.planning/research/PITFALLS.md` -- Pitfalls #3 (Vue collision), #5 (UnoCSS), #8 (tool count), #12 (dep conflicts)
- `.planning/REQUIREMENTS.md` -- All TMPL-*, COMP-*, CLI-03, MCP-02, MCP-03 requirements
- `.planning/STATE.md` -- Decisions and accumulated context from Phases 1-3

### Secondary (MEDIUM confidence)
- [Slidev UnoCSS Configuration](https://sli.dev/custom/config-unocss) -- confirms preset-wind3 default, @apply support via transformer-directives
- [Slidev Components in Slides](https://sli.dev/guide/component) -- confirms auto-import from `components/` directory
- [UnoCSS preset-wind4](https://unocss.dev/presets/wind4) -- Tailwind 4 compatible preset exists but is NOT Slidev's default
- [Slidev TailwindCSS Issue #2143](https://github.com/slidevjs/slidev/issues/2143) -- confirms TailwindCSS not supported in Slidev
- [Inspira UI Architecture](https://deepwiki.com/rahulv-official/inspira-ui) -- copy-paste distribution, registry JSON, TailwindCSS dependency
- [shadcn-vue registry-item.json](https://www.shadcn-vue.com/docs/registry/registry-item-json) -- registry schema pattern reference

### Tertiary (LOW confidence)
- Curated component list: Based on Inspira UI categories and The Wrong Rubric experience (from PROJECT.md context). Actual UnoCSS compatibility of each component needs empirical validation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new dependencies; all operations use existing patterns
- Architecture: HIGH - follows exact DI, CLI, MCP, and HTTP API patterns from Phases 1-3
- Pitfalls: HIGH - most are pre-identified in PITFALLS.md from pre-project research
- Template system design: HIGH - simple regex replace; delimiter decision already made
- Component registry design: HIGH - pure CRUD on existing schema table
- Curated component list: MEDIUM - registry entries are straightforward; actual UnoCSS compatibility needs per-component validation
- Seed data content: MEDIUM - template markdown content needs to be tested with actual Slidev rendering

**Research date:** 2026-03-13
**Valid until:** 2026-04-13 (stable domain; no fast-moving dependencies)
