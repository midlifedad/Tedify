# Phase 1: Data Layer & Monorepo Foundation - Research

**Researched:** 2026-03-13
**Domain:** pnpm monorepo, PGLite, Drizzle ORM, TypeScript ESM, StorageAdapter pattern
**Confidence:** HIGH

## Summary

Phase 1 establishes the entire technical foundation for Tedify: a pnpm monorepo with ESM throughout, a Drizzle ORM schema backed by PGLite (embedded Postgres in WASM) for local mode, a StorageAdapter interface with LocalFS implementation for slide Markdown files, and a `@tedify/core` package exporting all presentation and slide CRUD operations. The key architectural decision -- PGLite instead of SQLite -- means the same `pgTable` schema definitions work for both local (PGLite) and cloud (postgres.js) deployments with zero code branching.

The technology stack is mature and well-documented. Drizzle ORM v0.45.x has first-class PGLite support including a dedicated driver for drizzle-kit, runtime migrations via `drizzle-orm/pglite/migrator`, and programmatic schema push via `drizzle-kit/api` for testing. PGLite persists to the Node.js filesystem via `new PGlite('./path/to/datadir')` with no additional configuration. Vitest with in-memory PGLite instances provides fast, isolated database testing without Docker.

**Primary recommendation:** Build the monorepo with live TypeScript types (no per-package build step during development), use Drizzle's `drizzle-kit generate` + runtime `migrate()` for production migrations, and use `drizzle-kit push` / `pushSchema()` from `drizzle-kit/api` for test database setup.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PRES-01 | Create presentation with title and optional description | Drizzle `pgTable` schema + `@tedify/core` insert operations |
| PRES-02 | List all presentations showing title, date, slide count | Drizzle `select()` with `count()` aggregate on slides |
| PRES-03 | Archive a presentation (soft delete) | `is_archived` boolean column, `update().set()` |
| PRES-04 | Search presentations by title | Drizzle `ilike()` operator on title column |
| PRES-05 | Delete presentation and all its slides | Drizzle transaction: delete slides + delete presentation + StorageAdapter file cleanup |
| PRES-06 | View single presentation details | Drizzle `select().where(eq(id))` with slide count |
| PRES-07 | Update presentation title, description, or theme | Drizzle `update().set().where(eq(id))` |
| SLIDE-01 | Create slide with Markdown content | DB insert + StorageAdapter `writeFile()` for .md file |
| SLIDE-02 | View slide Markdown content and metadata | DB select + StorageAdapter `readFile()` |
| SLIDE-03 | Update slide Markdown content | DB update + StorageAdapter `writeFile()` |
| SLIDE-04 | Delete slide from presentation | DB delete + StorageAdapter `deleteFile()` + reposition remaining slides |
| SLIDE-05 | Reorder slides by changing position | DB transaction updating position integers |
| SLIDE-06 | Duplicate existing slide | DB insert with new UUID + StorageAdapter copy file + position management |
| DEPL-01 | Application runs locally with PGLite and filesystem storage | PGLite with NodeFS persistence + LocalFS StorageAdapter |
| ASSET-01 | Canonical asset URL scheme `/@tedify-assets/` | StorageAdapter interface defines URL resolution; LocalFS maps to filesystem paths |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@electric-sql/pglite` | ^0.2.x (latest) | Embedded Postgres via WASM | Eliminates dual-dialect problem; same pgTable schema for local+cloud |
| `drizzle-orm` | ^0.45.1 | Type-safe ORM with pgTable API | First-class PGLite support; single schema for PGLite and postgres.js |
| `drizzle-kit` | ^0.30.x | Schema migrations and tooling | Native PGLite driver; generate, push, and migrate commands |
| `pnpm` | ^9.x | Package manager + workspace | Fast, disk-efficient, workspace protocol for monorepo |
| `typescript` | ^5.5+ | Language | Strict mode, ESM, bundler moduleResolution |
| `vitest` | ^4.x | Test runner | Vite-native, fast, PGLite in-memory test databases |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `uuid` | ^10.x | UUID generation | Generating presentation/slide IDs (alternative: `crypto.randomUUID()`) |
| `tsx` | ^4.x | TypeScript execution | Running scripts, migrations, dev without build |
| `@slidev/cli` | ~52.12.0 | Slidev rendering engine | Pinned dependency for presentation rendering (Phase 2+, declared in Phase 1) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| PGLite | SQLite (better-sqlite3) | SQLite requires `sqliteTable` API -- incompatible with `pgTable`. Would need dual schema or abstraction layer. PGLite eliminates this entirely. |
| Drizzle ORM | Prisma | Prisma generates a client; heavier runtime. Drizzle is thinner, better pgTable/PGLite support. |
| Vitest | Jest | Jest needs extra config for ESM. Vitest is Vite-native, zero config for ESM monorepo. |
| `crypto.randomUUID()` | `uuid` package | Node 19.9+ has `crypto.randomUUID()` built-in. No extra dependency needed. Prefer built-in. |
| Custom StorageAdapter | Flystorage (`@flystorage/local-fs`) | Flystorage is a full abstraction library. Tedify only needs read/write/delete/exists/list -- simpler to hand-roll a 5-method interface than adopt a dependency. |

**Installation:**
```bash
# Root workspace
pnpm add -D typescript vitest drizzle-kit tsx

# @tedify/core package
pnpm add drizzle-orm @electric-sql/pglite
```

## Architecture Patterns

### Recommended Monorepo Structure
```
tedify/
├── pnpm-workspace.yaml          # packages: ['packages/*']
├── package.json                  # root: scripts, devDeps
├── tsconfig.base.json            # shared TS config
├── vitest.config.ts              # root-level test config (projects mode)
├── drizzle.config.ts             # Drizzle Kit config (PGLite driver)
├── packages/
│   ├── core/                     # @tedify/core
│   │   ├── package.json          # "type": "module"
│   │   ├── tsconfig.json         # extends ../../tsconfig.base.json
│   │   └── src/
│   │       ├── index.ts          # Public API barrel
│   │       ├── db/
│   │       │   ├── schema.ts     # All pgTable definitions
│   │       │   ├── connection.ts # PGLite/postgres.js factory
│   │       │   └── migrate.ts    # Runtime migration runner
│   │       ├── operations/
│   │       │   ├── presentations.ts  # Presentation CRUD
│   │       │   └── slides.ts         # Slide CRUD
│   │       ├── storage/
│   │       │   ├── adapter.ts        # StorageAdapter interface
│   │       │   └── local-fs.ts       # LocalFS implementation
│   │       └── types.ts              # Shared types
│   ├── cli/                      # @tedify/cli (Phase 2)
│   │   ├── package.json
│   │   └── src/
│   └── mcp/                      # @tedify/mcp (Phase 3)
│       ├── package.json
│       └── src/
```

### Pattern 1: Live Types (No Build Step for Development)

**What:** Use TypeScript source files directly during development via `exports` custom conditions. No per-package build step needed.
**When to use:** Always during development. Only build for production/publishing.

Root `tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "customConditions": ["@tedify/source"],
    "paths": {}
  }
}
```

Per-package `package.json` exports:
```json
{
  "name": "@tedify/core",
  "type": "module",
  "exports": {
    ".": {
      "import": {
        "@tedify/source": "./src/index.ts",
        "types": "./dist/index.d.ts",
        "default": "./dist/index.js"
      }
    }
  }
}
```

### Pattern 2: Database Connection Factory

**What:** A factory function that returns either a PGLite-backed or postgres.js-backed Drizzle instance based on configuration.
**When to use:** At application startup; injected into all operations.

```typescript
// Source: Drizzle ORM docs + PGLite docs
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import * as schema from './schema.js';

export type Database = ReturnType<typeof drizzlePglite<typeof schema>>;

export function createDatabase(config: {
  mode: 'local' | 'cloud';
  dataDir?: string;    // For local: PGLite data directory
  url?: string;        // For cloud: Postgres connection URL
}): Database {
  if (config.mode === 'local') {
    const client = new PGlite(config.dataDir ?? './data/pglite');
    return drizzlePglite({ client, schema });
  }
  // Cloud mode (Phase 7):
  // import { drizzle } from 'drizzle-orm/postgres-js';
  // import postgres from 'postgres';
  // const client = postgres(config.url!);
  // return drizzle({ client, schema });
  throw new Error('Cloud mode not implemented yet');
}
```

### Pattern 3: StorageAdapter Interface

**What:** An interface abstracting all file I/O so the same operations work with local filesystem and cloud S3.
**When to use:** All file operations go through this interface. Never use `fs` directly in operations code.

```typescript
// storage/adapter.ts
export interface StorageAdapter {
  /** Write content to a file path relative to presentation directory */
  writeFile(presId: string, relativePath: string, content: string): Promise<void>;

  /** Read file content */
  readFile(presId: string, relativePath: string): Promise<string>;

  /** Delete a file */
  deleteFile(presId: string, relativePath: string): Promise<void>;

  /** Check if a file exists */
  exists(presId: string, relativePath: string): Promise<boolean>;

  /** List files in a directory */
  listFiles(presId: string, directory: string): Promise<string[]>;

  /** Resolve a canonical asset URL to an actual path/URL */
  resolveAssetUrl(presId: string, assetRef: string): string;

  /** Get the base path for a presentation */
  getPresPath(presId: string): string;
}
```

### Pattern 4: Drizzle Schema with Reusable Column Helpers

**What:** DRY column definitions for common patterns (UUID PK, timestamps, user_id).
**When to use:** Every table definition.

```typescript
// Source: Drizzle ORM docs - pgTable, uuid, timestamp
import { pgTable, uuid, text, integer, boolean, timestamp, varchar } from 'drizzle-orm/pg-core';

// Reusable column helpers
const id = uuid('id').primaryKey().defaultRandom();
const createdAt = timestamp('created_at', { withTimezone: true }).defaultNow().notNull();
const updatedAt = timestamp('updated_at', { withTimezone: true }).defaultNow().notNull().$onUpdateFn(() => new Date());
const userId = text('user_id').notNull().default('default-user');

export const presentations = pgTable('presentations', {
  id,
  userId,
  title: text('title').notNull(),
  description: text('description'),
  theme: text('theme').default('default').notNull(),
  directoryPath: text('directory_path').notNull(),
  isArchived: boolean('is_archived').default(false).notNull(),
  createdAt,
  updatedAt,
});

export const slides = pgTable('slides', {
  id,
  presentationId: uuid('presentation_id').notNull().references(() => presentations.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  title: text('title'),
  slideType: text('slide_type').default('native').notNull(), // 'native' | 'embed'
  layout: text('layout').default('default'),
  templateId: uuid('template_id'),  // FK added in Phase 4
  markdownFilename: text('markdown_filename').notNull(),
  embedSource: text('embed_source'), // JSON string, nullable
  createdAt,
  updatedAt,
});

export const templates = pgTable('templates', {
  id,
  name: text('name').notNull(),
  category: text('category'),
  description: text('description'),
  layout: text('layout'),
  markdownTemplate: text('markdown_template').notNull(),
  parameters: text('parameters'), // JSON string
  componentIds: text('component_ids'), // JSON string
  createdAt,
});

export const components = pgTable('components', {
  id,
  name: text('name').notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  category: text('category').notNull(),
  description: text('description'),
  sourcePackage: text('source_package'),
  vueComponent: text('vue_component').notNull(),
  parameters: text('parameters'), // JSON string
  dependencies: text('dependencies'), // JSON string
  exampleUsage: text('example_usage'),
  isInstalled: boolean('is_installed').default(false).notNull(),
  createdAt,
});

export const assets = pgTable('assets', {
  id,
  presentationId: uuid('presentation_id').notNull().references(() => presentations.id, { onDelete: 'cascade' }),
  filename: text('filename').notNull(),
  type: text('type'), // MIME type
  storagePath: text('storage_path'),
  metadata: text('metadata'), // JSON string
  createdAt,
});
```

### Pattern 5: Canonical Asset URL Scheme

**What:** All asset references in Markdown use `/@tedify-assets/<presentation-id>/<filename>` as a canonical prefix. The StorageAdapter resolves this to the actual path.
**When to use:** Every time an asset URL is stored or generated.

```typescript
// In StorageAdapter
const ASSET_URL_PREFIX = '/@tedify-assets/';

// LocalFS resolves to filesystem:
// /@tedify-assets/abc-123/images/hero.png -> /home/user/.tedify/presentations/abc-123/assets/images/hero.png

// S3 resolves to CDN URL (Phase 7):
// /@tedify-assets/abc-123/images/hero.png -> https://assets.tedify.app/abc-123/images/hero.png
```

### Anti-Patterns to Avoid
- **Absolute filesystem paths in DB or Markdown:** Always use relative paths or canonical `/@tedify-assets/` URLs. Absolute paths break cloud mode and portability.
- **Raw SQL queries:** Always use Drizzle query builder. Raw SQL bypasses type safety and makes schema changes risky.
- **Business logic in CLI or MCP packages:** All logic lives in `@tedify/core`. CLI and MCP are thin wrappers that call core functions.
- **Per-package build steps during development:** Use live types pattern. Building every package on every change wastes time.
- **Shared mutable database connections:** Use factory function; inject database instance. Enables testing and mode switching.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| UUID generation | Custom ID scheme | `uuid('id').primaryKey().defaultRandom()` in Drizzle | Postgres `gen_random_uuid()` is standard, collision-resistant |
| Database migrations | Custom SQL runner | `drizzle-kit generate` + `migrate()` from `drizzle-orm/pglite/migrator` | Tracks migration state, handles ordering, rollback-aware |
| Test database setup | Manual CREATE TABLE scripts | `pushSchema()` from `drizzle-kit/api` | Programmatically diffs schema and applies; always in sync with schema.ts |
| Monorepo dependency linking | Custom symlinks | `pnpm workspace:*` protocol | Handles resolution, hoisting, and publishing automatically |
| TypeScript path resolution | `tsconfig paths` with manual aliases | `package.json exports` with `@tedify/source` condition | Works with all tools (Vitest, tsx, Vite) without extra plugins |

**Key insight:** The Drizzle + PGLite ecosystem provides tooling for every step from schema definition to migration to testing. The main risk is trying to work around the tooling rather than using it as designed.

## Common Pitfalls

### Pitfall 1: Reusing Column Helper References
**What goes wrong:** Defining `const id = uuid('id').primaryKey().defaultRandom()` once and spreading it into multiple tables may cause Drizzle to treat them as the same column reference.
**Why it happens:** Drizzle column builders may share internal state.
**How to avoid:** Use a function that returns a new column builder each time:
```typescript
const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull();
```
**Warning signs:** Strange migration output or "column already belongs to table" errors.

### Pitfall 2: ESM Import Extensions
**What goes wrong:** Imports without `.js` extensions fail at runtime in Node.js ESM.
**Why it happens:** TypeScript with `"module": "ESNext"` and `"moduleResolution": "bundler"` does not enforce extensions, but Node.js ESM requires them.
**How to avoid:** Since we use `tsx` and Vitest (both use Vite's resolver), extension-less imports work. But if running compiled output directly with `node`, add `.js` extensions. For this project, `tsx` handles everything.
**Warning signs:** `ERR_MODULE_NOT_FOUND` when running `node` directly.

### Pitfall 3: PGLite Data Directory Permissions
**What goes wrong:** PGLite fails to create or write to its data directory.
**Why it happens:** The directory must exist and be writable. PGLite creates internal structure inside it.
**How to avoid:** Ensure the data directory path exists before creating the PGLite instance. Create it programmatically with `fs.mkdirSync(path, { recursive: true })`.
**Warning signs:** WASM errors about file operations on startup.

### Pitfall 4: Drizzle `$onUpdateFn` Does Not Trigger on DB-Level Updates
**What goes wrong:** `updatedAt` column with `$onUpdateFn(() => new Date())` only fires when using Drizzle's `.update()` method, not on raw SQL or other clients.
**Why it happens:** `$onUpdateFn` is a Drizzle ORM-level hook, not a database trigger.
**How to avoid:** This is fine for Tedify since all updates go through `@tedify/core` which uses Drizzle. If cross-client updates were needed, a Postgres trigger would be required instead.
**Warning signs:** `updated_at` not changing after updates from non-Drizzle clients.

### Pitfall 5: Transaction Handling for Slide Reorder
**What goes wrong:** Reordering slides without a transaction can leave position gaps or duplicates if interrupted.
**Why it happens:** Updating multiple position values is not atomic without a transaction.
**How to avoid:** Always use `db.transaction()` for reorder and delete operations that affect multiple slides' positions.
**Warning signs:** Slides with duplicate or missing position values after errors.

### Pitfall 6: PGLite Bundler Configuration
**What goes wrong:** Vite/bundlers error with "Invalid FS bundle size" when processing PGLite.
**Why it happens:** PGLite includes large WASM files that bundlers try to optimize.
**How to avoid:** For `@tedify/core` (a Node.js library), this is not a concern -- PGLite runs in Node.js, not bundled for browser. If UI needs direct DB access (it should not -- it goes through HTTP API), exclude PGLite from bundler optimization.
**Warning signs:** Bundle errors mentioning WASM or invalid FS.

## Code Examples

Verified patterns from official sources:

### Database Connection with PGLite (Local Mode)
```typescript
// Source: https://orm.drizzle.team/docs/connect-pglite
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from './schema.js';

// Persistent storage on filesystem
const client = new PGlite('./data/pglite');
const db = drizzle({ client, schema });

// In-memory (for tests)
const testClient = new PGlite();
const testDb = drizzle({ client: testClient, schema });
```

### Runtime Migrations
```typescript
// Source: https://orm.drizzle.team/docs/migrations
import { migrate } from 'drizzle-orm/pglite/migrator';
import { drizzle } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';

const client = new PGlite('./data/pglite');
const db = drizzle({ client });

await migrate(db, { migrationsFolder: './drizzle' });
```

### Drizzle Kit Configuration for PGLite
```typescript
// drizzle.config.ts
// Source: https://orm.drizzle.team/docs/drizzle-kit-push (PGLite section)
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  schema: './packages/core/src/db/schema.ts',
  dialect: 'postgresql',
  driver: 'pglite',
  dbCredentials: {
    url: './data/pglite',
  },
});
```

### Vitest Test Setup with In-Memory PGLite
```typescript
// Source: Community pattern (drizzle-team/drizzle-orm Discussion #4216)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from '../src/db/schema.js';

let client: PGlite;
let db: ReturnType<typeof drizzle>;

beforeEach(async () => {
  client = new PGlite(); // in-memory
  db = drizzle({ client, schema });

  // Apply schema programmatically (no migration files needed for tests)
  // Option A: Use pushSchema from drizzle-kit/api
  const { pushSchema } = await import('drizzle-kit/api');
  const { apply } = await pushSchema(schema, db as any);
  await apply();
});

afterEach(async () => {
  await client.close();
});

it('creates a presentation', async () => {
  const [pres] = await db.insert(schema.presentations).values({
    title: 'Test Presentation',
    directoryPath: '/test/path',
  }).returning();

  expect(pres.title).toBe('Test Presentation');
  expect(pres.id).toBeDefined();
});
```

### pnpm-workspace.yaml
```yaml
packages:
  - 'packages/*'
```

### Slide Position Reorder in Transaction
```typescript
// Source: Drizzle ORM docs - transactions
import { eq } from 'drizzle-orm';
import { slides } from './schema.js';

export async function reorderSlides(
  db: Database,
  presentationId: string,
  slideIds: string[], // ordered array of slide IDs
): Promise<void> {
  await db.transaction(async (tx) => {
    for (let i = 0; i < slideIds.length; i++) {
      await tx
        .update(slides)
        .set({ position: i, updatedAt: new Date() })
        .where(eq(slides.id, slideIds[i]));
    }
  });
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SQLite + Postgres dual schema | PGLite: single pgTable schema everywhere | PGLite stable 2024 | Eliminates dual-dialect problem entirely |
| `drizzle-kit migrate` CLI only | `driver: 'pglite'` in drizzle.config.ts + runtime `migrate()` | drizzle-kit 0.30.x | PGLite is now a first-class drizzle-kit driver |
| Jest for testing | Vitest 4.x | Vitest 3.0 (2025) | Vite-native, ESM-first, faster |
| TypeScript `paths` for monorepo imports | `package.json exports` with custom conditions | 2024-2025 | Works with all tools without plugins |
| `serial` for auto-increment IDs | `uuid().defaultRandom()` | Drizzle convention | UUIDs are standard for distributed/cloud-ready apps |
| `$onUpdate` for timestamps | `$onUpdateFn(() => new Date())` | drizzle-orm 0.30+ | App-level hook, not DB trigger |

**Deprecated/outdated:**
- `sqliteTable` for local mode: Replaced by PGLite with `pgTable`
- Drizzle `serial` type for IDs: Still works but UUIDs preferred for Tedify's architecture
- `drizzle-kit studio` with PGLite: Had issues historically, check current support before relying on it

## Open Questions

1. **Drizzle `pushSchema()` API stability**
   - What we know: `drizzle-kit/api` exports `pushSchema()` for programmatic schema application. Community uses it for testing.
   - What's unclear: Whether this is a stable, documented API or an internal one that could change. The Drizzle team is working on v1.0 beta.
   - Recommendation: Use it for tests (low risk if API changes -- just update test helpers). For production, use `migrate()` with generated SQL files.

2. **PGLite concurrent access**
   - What we know: PGLite is single-connection by design (WASM Postgres). No WAL mode like SQLite.
   - What's unclear: Whether concurrent read/write from CLI and a running dev server will cause issues.
   - Recommendation: For Phase 1 (no dev server yet), this is not a concern. In Phase 2+, operations should go through a single `@tedify/core` instance or use file-level locking.

3. **Drizzle ORM v1.0 migration**
   - What we know: Drizzle v1.0 beta is available. The upgrade guide exists at `orm.drizzle.team/docs/upgrade-v1`.
   - What's unclear: Timeline for stable release and breaking changes.
   - Recommendation: Start with v0.45.x (stable). v1.0 upgrade can happen in a future phase if needed. The schema definition API (`pgTable`) is stable across versions.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.x |
| Config file | `vitest.config.ts` in root (Wave 0) |
| Quick run command | `pnpm test --filter @tedify/core` |
| Full suite command | `pnpm -r test` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PRES-01 | Create presentation | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "create" --reporter=verbose` | Wave 0 |
| PRES-02 | List presentations with slide count | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "list" --reporter=verbose` | Wave 0 |
| PRES-03 | Archive presentation | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "archive" --reporter=verbose` | Wave 0 |
| PRES-04 | Search presentations by title | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "search" --reporter=verbose` | Wave 0 |
| PRES-05 | Delete presentation and slides | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "delete" --reporter=verbose` | Wave 0 |
| PRES-06 | Get single presentation | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "get" --reporter=verbose` | Wave 0 |
| PRES-07 | Update presentation | unit | `pnpm vitest run packages/core/src/operations/__tests__/presentations.test.ts -t "update" --reporter=verbose` | Wave 0 |
| SLIDE-01 | Create slide with Markdown | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "create" --reporter=verbose` | Wave 0 |
| SLIDE-02 | Read slide content | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "read" --reporter=verbose` | Wave 0 |
| SLIDE-03 | Update slide content | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "update" --reporter=verbose` | Wave 0 |
| SLIDE-04 | Delete slide | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "delete" --reporter=verbose` | Wave 0 |
| SLIDE-05 | Reorder slides | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "reorder" --reporter=verbose` | Wave 0 |
| SLIDE-06 | Duplicate slide | integration | `pnpm vitest run packages/core/src/operations/__tests__/slides.test.ts -t "duplicate" --reporter=verbose` | Wave 0 |
| DEPL-01 | PGLite + LocalFS works | integration | `pnpm vitest run packages/core/src/__tests__/integration.test.ts --reporter=verbose` | Wave 0 |
| ASSET-01 | Asset URL scheme resolves | unit | `pnpm vitest run packages/core/src/storage/__tests__/adapter.test.ts --reporter=verbose` | Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm vitest run packages/core --reporter=verbose`
- **Per wave merge:** `pnpm -r test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `vitest.config.ts` -- root-level Vitest configuration with projects mode
- [ ] `packages/core/vitest.config.ts` -- per-package Vitest config
- [ ] `packages/core/src/operations/__tests__/presentations.test.ts` -- presentation CRUD tests
- [ ] `packages/core/src/operations/__tests__/slides.test.ts` -- slide CRUD + storage tests
- [ ] `packages/core/src/storage/__tests__/adapter.test.ts` -- StorageAdapter + asset URL tests
- [ ] `packages/core/src/__tests__/integration.test.ts` -- end-to-end PGLite + LocalFS integration
- [ ] `packages/core/src/__tests__/helpers/setup-db.ts` -- shared test helper for PGLite + pushSchema
- [ ] Framework install: `pnpm add -D vitest` at root

## Sources

### Primary (HIGH confidence)
- [Drizzle ORM - PGLite connection](https://orm.drizzle.team/docs/connect-pglite) - setup, initialization, driver options
- [Drizzle ORM - Get Started with PGLite](https://orm.drizzle.team/docs/get-started/pglite-new) - full tutorial, schema, CRUD, config
- [Drizzle ORM - Migrations](https://orm.drizzle.team/docs/migrations) - 6 migration approaches, runtime migrate()
- [Drizzle ORM - drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) - PGLite driver config example
- [PGLite - Filesystems](https://pglite.dev/docs/filesystems) - NodeFS, MemoryFS, IdbFS, OPFS options
- [PGLite - ORM Support](https://pglite.dev/docs/orm-support) - Drizzle integration confirmation
- [PGLite - Getting Started](https://pglite.dev/docs/) - installation, persistence, queries
- [pnpm - Workspaces](https://pnpm.io/workspaces) - workspace protocol, configuration

### Secondary (MEDIUM confidence)
- [Drizzle ORM PostgreSQL Best Practices (2025)](https://gist.github.com/productdevbook/7c9ce3bbeb96b3fabc3c7c2aa2abc717) - UUID, timestamp, indexing patterns
- [Live Types in TypeScript Monorepo](https://colinhacks.com/essays/live-types-typescript-monorepo) - custom conditions approach
- [Drizzle ORM + PGLite migration discussion](https://github.com/drizzle-team/drizzle-orm/discussions/2532) - driver: 'pglite' config solution
- [Testing with PGLite + Drizzle + Vitest](https://nikolamilovic.com/posts/fun-sane-node-tdd-postgres-pglite-drizzle-vitest/) - pushSchema, snapshot, test isolation
- [Testing Node.js + Postgres with Drizzle & PGLite](https://dev.to/benjamindaniel/how-to-test-your-nodejs-postgres-app-using-drizzle-pglite-4fb3) - vi.mock pattern, beforeAll setup

### Tertiary (LOW confidence)
- `pushSchema()` API from `drizzle-kit/api` -- used in community but may be undocumented/unstable. Validate before relying on it for production.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries have official docs, first-class integration, and active maintenance
- Architecture: HIGH - Monorepo + Drizzle + PGLite pattern is well-documented and widely used
- Pitfalls: HIGH - Pitfalls sourced from official docs and community issues
- StorageAdapter: MEDIUM - Interface design is straightforward but custom (no existing library used)
- Test setup (pushSchema): MEDIUM - Community-validated but API stability unclear

**Research date:** 2026-03-13
**Valid until:** 2026-04-13 (30 days -- stable ecosystem, Drizzle v1.0 may ship but v0.45 remains supported)
