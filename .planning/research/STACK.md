# Technology Stack

**Project:** Tedify -- Agentic-First Presentation Platform on Slidev
**Researched:** 2026-03-13
**Overall Confidence:** HIGH (all core choices verified against current releases)

---

## Recommended Stack

### Runtime & Language

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Node.js | 22.x LTS | Runtime | Active LTS until April 2027. Slidev requires >= 18.0, but 22.x gives native ESM, stable `fetch`, and upcoming TS config support. Node 20 EOL is April 2026 -- too close. | HIGH |
| TypeScript | 5.9.x | Language | Stable production release. TS 6.0 RC just announced (March 2026) but is a transition release before the Go-based TS 7.0. Do NOT adopt 6.0 yet -- let it stabilize for 2-3 months. Pin 5.9.x. | HIGH |
| pnpm | 10.x | Package manager | v10.32.1 is current stable. Workspace support is first-class. Disk-efficient via content-addressable store. pnpm 11 alpha exists -- ignore it. | HIGH |

### Presentation Engine

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Slidev | ~52.12.0 | Rendering engine | Latest stable as of March 2026. Pin with tilde (~) to accept patch releases but not minor bumps. Slidev releases every 2-3 weeks -- upgrade deliberately after integration testing. | HIGH |
| @slidev/cli | ~52.12.0 | CLI/dev server | Paired with Slidev core. Provides `slidev dev`, `slidev build`, `slidev export`. | HIGH |
| UnoCSS | (bundled) | Atomic CSS | Ships with Slidev since v0.42. Uses `@unocss/preset-wind3` which is Tailwind-compatible. Do NOT install TailwindCSS separately -- UnoCSS covers it. Components using Tailwind classes work via UnoCSS's wind preset. | HIGH |

### Database Layer

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Drizzle ORM | 0.45.x | Data access layer | Identical query syntax across SQLite, Postgres, and Turso. Type-safe schema definitions. The spec calls for database abstraction -- Drizzle is the only ORM that does this cleanly without code-gen. v1.0.0-beta exists but is pre-release. Stay on 0.45.x for stability. | HIGH |
| drizzle-kit | 0.30.x | Migrations | Schema diffing, migration generation, `drizzle-kit push` for dev. The beta v1.0.0-beta.x has an architecture rewrite -- promising but not stable. Match drizzle-kit to drizzle-orm's stable track. | HIGH |
| better-sqlite3 | 12.x | SQLite driver (local) | v12.6.2 stable, synchronous API ideal for CLI tools. Drizzle has first-class `drizzle-orm/better-sqlite3` driver. Native addon compiles cleanly on macOS/Linux. | HIGH |
| postgres.js | 3.x | Postgres driver (cloud) | Use `postgres.js` (the `postgres` npm package), NOT `pg` (node-postgres). Reason: postgres.js is pure JS (no native compilation), faster on benchmarks, and Drizzle's `drizzle-orm/postgres-js` driver is mature. Prepared statements are on by default -- good for production. | MEDIUM |
| @types/better-sqlite3 | latest | Type definitions | Required for TypeScript with better-sqlite3. | HIGH |

**Why NOT Turso for cloud?** The MVP spec mentions Turso as an option, and Turso is excellent for read-heavy edge workloads. However, for an MVP deploying to a single cloud instance (tedify.app), Postgres is the safer choice: mature ecosystem, no vendor lock-in, trivially available on Railway/Render/Fly.io, and handles write concurrency better. Turso can be evaluated for Phase 2 if edge deployment becomes relevant. Drizzle supports Turso via `@libsql/client` -- the migration path is clean.

### CLI Framework

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Commander.js | 14.x | CLI framework | 35M weekly downloads. Noun-verb subcommands via `.command()`. `--json` flags trivial to add. Commander 15 (May 2026) goes ESM-only -- stay on 14.x until the Slidev/Vite ecosystem is fully ESM-aligned. | HIGH |

### MCP Server

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| @modelcontextprotocol/sdk | 1.27.x | MCP protocol | v1.27.1 is current stable. v2 was targeting Q1 2026 stable but is still pre-alpha as of March 13. Use v1.x for production. v1.x will get bug fixes for 6+ months after v2 ships. Stdio transport is the correct choice for local agent integration. | HIGH |

**MCP transport decision:** Use stdio for local mode (agent spawns server as child process). For cloud mode, Streamable HTTP transport (added in SDK 1.10.0) enables remote agent access. Implement stdio first, add HTTP transport in a later phase.

### File Watching & Live Reload

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| chokidar | 4.x | File watcher | v4 reduced dependencies from 13 to 1. v5 exists (ESM-only, Node >= 20) but is newer and less battle-tested in monorepo setups. chokidar 4.x supports both CJS and ESM. Used in ~30M repos. Watches slide file changes to trigger slides.md regeneration. | MEDIUM |
| ws | 8.x | WebSocket server | v8.19.0 is current. Lightweight, zero-dependency WebSocket server. Sends reload notifications to browser on slide changes. Do NOT use Socket.IO -- it is overkill for a simple notification channel. | HIGH |

### UI & Interaction

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Vue 3 | (bundled) | UI framework | Ships with Slidev. All Tedify UI components are Vue 3 SFCs. Do NOT install Vue separately -- use Slidev's bundled version. | HIGH |
| vue-draggable-plus | 0.6.x | Drag-and-drop | v0.6.1 current. SortableJS wrapper with Vue 3 composition API support. Provides component, hook (`useDraggable`), and directive patterns. Superior to deprecated `vuedraggable` (Vue 2 era). | HIGH |

### Asset Storage (Cloud)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| @aws-sdk/client-s3 | 3.x | S3-compatible storage | Works with AWS S3, Cloudflare R2, DigitalOcean Spaces, and any S3-compatible provider. Use Cloudflare R2 for cloud deployment: zero egress fees, 10 GB free tier, $0.015/GB/month. The `@aws-sdk/client-s3` SDK works unchanged with R2 by setting a custom endpoint. | HIGH |

**Why Cloudflare R2 specifically?** For a single-user MVP, R2's free tier (10 GB storage, 1M writes, 10M reads/month) will likely cover all usage at zero cost. No egress fees ever. S3 API-compatible, so switching to AWS S3 or other providers later is trivial.

### Validation

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Zod | 4.x | Schema validation | v4.3.6 current. TypeScript-first, zero-dependency. Use for CLI input validation, MCP tool parameter validation, API request validation. Drizzle has `drizzle-zod` for generating Zod schemas from Drizzle table definitions -- use it. | HIGH |

### Testing

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Vitest | 4.x | Test runner | v4.1.0 current. Native Vite integration (shares Slidev's build pipeline). 10x faster than Jest with native ESM. Use for unit tests (data layer, CLI commands, generation pipeline) and integration tests (SQLite + Postgres). | HIGH |

### Build & Dev Tooling

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| tsup | 8.x | CLI/MCP bundler | v8.5.1 current. Bundles TypeScript CLI and MCP server to distributable JS. Zero-config, powered by esbuild. Produces CJS and ESM. Do NOT use `tsc` for building -- it is slow and does not bundle. | HIGH |
| tsx | latest | Dev runner | Runs TypeScript directly for development without compilation step. Use for `pnpm dev` scripts. | HIGH |
| Vite | (bundled) | UI dev server | Ships with Slidev. Do NOT install separately. | HIGH |

### Code Quality

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| ESLint | 9.x | Linter | Flat config is default since v9. Use `eslint.config.ts` with `typescript-eslint` and `defineConfig()`. | HIGH |
| typescript-eslint | latest | TS linting rules | Provides type-aware linting. Use recommended config. | HIGH |
| Prettier | 3.x | Formatter | Standard code formatting. Configure once, never think about it. | HIGH |

---

## Workspace Structure

```
tedify/
  pnpm-workspace.yaml
  package.json                    # Root: shared dev deps, scripts
  tsconfig.base.json              # Shared TS config
  drizzle.config.ts               # Drizzle migration config
  packages/
    core/                         # Shared data layer, types, utilities
      package.json
      src/
        db/
          schema.ts               # Drizzle schema (single source of truth)
          client.ts               # Database client factory (SQLite or Postgres)
          migrations/             # Generated by drizzle-kit
        storage/
          adapter.ts              # Storage abstraction (local fs / S3)
          local.ts
          s3.ts
        services/                 # Business logic (presentations, slides, templates, components)
        generation/               # slides.md generation pipeline
        types/                    # Shared TypeScript types
    cli/                          # CLI package
      package.json
      src/
        index.ts                  # Commander.js entry point
        commands/                 # Noun-verb command modules
    mcp/                          # MCP server package
      package.json
      src/
        index.ts                  # MCP server entry (stdio transport)
        tools/                    # Tool definitions wrapping core services
    ui/                           # Slidev extension / dashboard UI
      package.json                # Depends on @slidev/cli
      components/                 # Vue 3 components (dashboard, browser panel, drag-drop)
      layouts/                    # Custom Slidev layouts
      setup/                     # Slidev setup hooks
```

**Why this structure?** The `core` package contains all business logic and data access. CLI, MCP, and UI are thin wrappers that call into `core`. This means:
- CLI and MCP share identical behavior (both call the same service functions)
- Testing targets `core` -- no need to test through CLI or MCP layers
- Database adapter pattern lives in one place
- Adding a REST API later (for cloud mode) is just another thin wrapper

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| ORM | Drizzle ORM | Prisma | Prisma cannot share schema across SQLite and Postgres without separate schema files. Code-gen step adds friction. Drizzle is lighter and more SQL-aware. |
| ORM | Drizzle ORM | Kysely | Kysely is query-builder only (no schema definition, no migrations). Drizzle provides both. |
| CLI Framework | Commander.js | oclif | oclif is heavy (scaffolding, plugins, hooks). Tedify's CLI is straightforward noun-verb -- Commander handles this with minimal boilerplate. |
| CLI Framework | Commander.js | yargs | yargs API is less clean for TypeScript subcommand patterns. Commander's `.command()` chaining maps directly to the noun-verb spec. |
| WebSocket | ws | Socket.IO | Socket.IO adds rooms, namespaces, reconnection -- none needed. Tedify sends one-way "reload" notifications. `ws` is 0 dependencies. |
| Drag-and-Drop | vue-draggable-plus | @dnd-kit (React) | React library. Tedify is Vue 3 (Slidev). |
| Drag-and-Drop | vue-draggable-plus | raw SortableJS | vue-draggable-plus wraps SortableJS with Vue 3 reactivity. Using raw SortableJS means manual DOM-to-state sync. |
| File Watching | chokidar | Node.js fs.watch | `fs.watch` has platform inconsistencies (macOS kqueue vs Linux inotify). chokidar normalizes these. |
| Postgres Driver | postgres.js | pg (node-postgres) | postgres.js is pure JS (no native addon), slightly faster in benchmarks, and has a cleaner API. Both work with Drizzle. |
| Cloud DB | Postgres | Turso (libSQL) | Turso excels at edge/read-heavy workloads. Tedify MVP is single-instance, write-mixed. Postgres is simpler to operate, universally available on hosting platforms. Migration path to Turso via Drizzle is clean if needed later. |
| CSS Framework | UnoCSS (bundled) | TailwindCSS | Slidev bundles UnoCSS with `@unocss/preset-wind3` (Tailwind-compatible). Installing Tailwind separately would conflict. UnoCSS's wind preset covers the vast majority of Tailwind utility classes. |
| Test Runner | Vitest | Jest | Vitest shares Vite's transform pipeline (same as Slidev). Zero config for TypeScript/ESM. Jest requires babel/ts-jest transforms -- friction with Vite-based projects. |
| Bundler | tsup | esbuild (raw) | tsup wraps esbuild with sensible defaults (DTS generation, multiple output formats). Raw esbuild requires more config. |
| Validation | Zod | io-ts / ArkType | Zod 4 is the de facto standard for TypeScript validation. Drizzle has first-party `drizzle-zod` integration. ArkType is interesting but smaller ecosystem. |
| Storage | Cloudflare R2 | AWS S3 | R2 has zero egress fees and a generous free tier. For a single-user MVP, R2 is effectively free. Same API as S3 (via @aws-sdk/client-s3). |
| Package Manager | pnpm | npm / yarn | pnpm workspace support is superior, disk usage is lower, and install speed is faster. Yarn 4+ (Berry) is viable but adds PnP complexity. |

---

## Version Pinning Strategy

| Category | Strategy | Rationale |
|----------|----------|-----------|
| Slidev | Tilde (~52.12.0) | Accept patches, control minor bumps. Test before upgrading. |
| Drizzle ORM | Caret (^0.45.0) | Minor releases within 0.x are additive. v1.0 beta is separate. |
| MCP SDK | Caret (^1.27.0) | Stable v1.x track. Will evaluate v2 after stable release. |
| Commander.js | Caret (^14.0.0) | Stable, mature. v15 (ESM-only) arrives May 2026 -- evaluate then. |
| TypeScript | Tilde (~5.9.0) | TS 6.0 is a transition release. Stay on 5.9.x until 6.0 stabilizes. |
| Node.js | >=22.0.0 | Enforce LTS. Matches Slidev's >= 18.0 requirement with headroom. |
| Everything else | Caret (^) | Standard semver. Lockfile provides reproducibility. |

---

## Installation

```bash
# Initialize workspace
pnpm init
# Create pnpm-workspace.yaml with packages: ['packages/*']

# Core dependencies
pnpm add -w typescript@~5.9.0

# packages/core
pnpm add --filter @tedify/core \
  drizzle-orm@^0.45.0 \
  better-sqlite3@^12.6.0 \
  postgres@^3.4.0 \
  @aws-sdk/client-s3@^3.0.0 \
  zod@^4.3.0 \
  drizzle-zod@latest \
  chokidar@^4.0.0 \
  ws@^8.19.0

pnpm add --filter @tedify/core -D \
  drizzle-kit@^0.30.0 \
  @types/better-sqlite3@latest \
  @types/ws@latest

# packages/cli
pnpm add --filter @tedify/cli \
  commander@^14.0.0

# packages/mcp
pnpm add --filter @tedify/mcp \
  @modelcontextprotocol/sdk@^1.27.0

# packages/ui (Slidev + extensions)
pnpm add --filter @tedify/ui \
  @slidev/cli@~52.12.0 \
  @slidev/theme-default@latest \
  vue-draggable-plus@^0.6.0

# Dev dependencies (workspace root)
pnpm add -wD \
  vitest@^4.1.0 \
  tsup@^8.5.0 \
  tsx@latest \
  eslint@^9.0.0 \
  typescript-eslint@latest \
  prettier@^3.0.0
```

---

## Environment Configuration

```bash
# Local mode (default)
TEDIFY_MODE=local
TEDIFY_DB_PATH=~/.tedify/tedify.db

# Cloud mode
TEDIFY_MODE=cloud
DATABASE_URL=postgres://user:pass@host:5432/tedify
S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
S3_BUCKET=tedify-assets
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
```

The `TEDIFY_MODE` environment variable drives the adapter pattern: `local` initializes better-sqlite3 + filesystem storage; `cloud` initializes postgres.js + S3 storage. Application code is mode-agnostic.

---

## Key Integration Points

### Slidev Integration Strategy

Tedify does NOT fork or modify Slidev internals. Integration happens through:

1. **File interface:** Tedify generates `slides.md` -- Slidev reads it. This is the primary contract.
2. **Custom components:** Vue SFCs in the `components/` directory auto-register in Slidev.
3. **Custom layouts:** Vue SFCs in the `layouts/` directory extend Slidev's layout system.
4. **Vite plugin:** If needed, Tedify can add Vite plugins via `vite.config.ts` -- Slidev merges these.
5. **Vue app setup:** `setup/main.ts` can register global Vue plugins.

**What Tedify owns:** Database, CLI, MCP, generation pipeline, dashboard, drag-and-drop, template system, component registry.
**What Slidev owns:** Rendering, transitions, animations, presenter mode, code highlighting, PDF export.

### UnoCSS and Component Styling

Slidev bundles UnoCSS with `@unocss/preset-wind3` (Tailwind-compatible utilities). Components from Inspira UI (which use Tailwind classes) will work for standard utilities. For advanced Tailwind features not in the wind preset, use UnoCSS shortcuts or custom rules in `uno.config.ts`. Do NOT install TailwindCSS alongside UnoCSS -- they will conflict.

### Drizzle Dual-Database Pattern

```typescript
// packages/core/src/db/client.ts
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import Database from 'better-sqlite3';
import postgres from 'postgres';
import * as schema from './schema';

export function createDb() {
  if (process.env.TEDIFY_MODE === 'cloud') {
    const client = postgres(process.env.DATABASE_URL!);
    return drizzlePostgres(client, { schema });
  }
  const sqlite = new Database(process.env.TEDIFY_DB_PATH || '~/.tedify/tedify.db');
  sqlite.pragma('journal_mode = WAL');
  return drizzleSqlite(sqlite, { schema });
}
```

Schema is defined ONCE in Drizzle's schema DSL. `drizzle-kit generate` produces migrations for both dialects.

---

## Cloud Deployment Target

| Component | Service | Rationale |
|-----------|---------|-----------|
| Application | Railway | One-click Node.js deployment, built-in Postgres addon, ENV management, custom domain support. Has Drizzle + Node.js + Postgres template. |
| Database | Railway Postgres | Managed, zero-config, included in Railway plan. |
| Asset Storage | Cloudflare R2 | Zero egress, 10 GB free, S3-compatible. |
| Domain | tedify.app | Custom domain on Railway. |

**Alternative hosting:** Fly.io or Render are equally viable. Railway chosen because the Swarmify workspace already uses it (operational familiarity).

---

## What NOT to Install

| Technology | Why Not |
|------------|---------|
| TailwindCSS | Conflicts with Slidev's bundled UnoCSS. Use UnoCSS's `@unocss/preset-wind3` instead. |
| Prisma | Cannot abstract SQLite and Postgres with a single schema. Code-gen adds build complexity. |
| Express / Fastify | Not needed for MVP. CLI and MCP are the interfaces. If a REST API is needed for cloud mode, add it in Phase 2 as a thin wrapper over core services. |
| Socket.IO | Overkill. `ws` sends simple reload notifications. |
| Jest | Vitest is faster, shares Vite's transform pipeline, zero config for this stack. |
| TypeScript 6.0 | Transition release. Let it stabilize. Pin 5.9.x. |
| Commander 15 | ESM-only, arrives May 2026. Commander 14 is stable and well-supported. |
| MCP SDK v2 | Pre-alpha. Use v1.27.x. Evaluate v2 after stable release (likely Q2 2026). |
| Webpack | Vite is the build tool (bundled with Slidev). No reason for Webpack. |
| Mongoose / TypeORM / Sequelize | Wrong paradigm. Drizzle is purpose-built for this use case. |

---

## Sources

- [Slidev GitHub Releases](https://github.com/slidevjs/slidev/releases) -- v52.12.0 confirmed (HIGH confidence)
- [Drizzle ORM Official Docs](https://orm.drizzle.team/) -- v0.45.x, SQLite + Postgres support (HIGH confidence)
- [Drizzle ORM Latest Releases](https://orm.drizzle.team/docs/latest-releases) -- v1.0.0-beta status (HIGH confidence)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) -- v1.27.1, v2 pre-alpha status (HIGH confidence)
- [MCP TypeScript SDK V2 Docs](https://ts.sdk.modelcontextprotocol.io/v2/) -- v2 targeting Q1 2026 stable (MEDIUM confidence)
- [Commander.js npm](https://www.npmjs.com/package/commander) -- v14.x stable, v15 May 2026 (HIGH confidence)
- [vue-draggable-plus npm](https://www.npmjs.com/package/vue-draggable-plus) -- v0.6.1 (HIGH confidence)
- [chokidar GitHub](https://github.com/paulmillr/chokidar) -- v4/v5 status (HIGH confidence)
- [ws npm](https://www.npmjs.com/package/ws) -- v8.19.0 (HIGH confidence)
- [better-sqlite3 GitHub](https://github.com/WiseLibs/better-sqlite3) -- v12.x (HIGH confidence)
- [Vitest v4 Blog](https://vitest.dev/blog/vitest-4) -- v4.1.0 (HIGH confidence)
- [TypeScript 6.0 RC Announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0-rc/) -- stay on 5.9.x rationale (HIGH confidence)
- [Zod Official Site](https://zod.dev/) -- v4.3.6 (HIGH confidence)
- [Node.js Releases](https://nodejs.org/en/about/previous-releases) -- v22 LTS status (HIGH confidence)
- [pnpm npm](https://www.npmjs.com/package/pnpm) -- v10.32.1 (HIGH confidence)
- [Cloudflare R2 Pricing](https://developers.cloudflare.com/r2/pricing/) -- free tier details (HIGH confidence)
- [Slidev UnoCSS Config](https://sli.dev/custom/config-unocss) -- UnoCSS + wind3 preset (HIGH confidence)
- [tsup npm](https://www.npmjs.com/package/tsup) -- v8.5.1 (HIGH confidence)
- [Slidev Components Guide](https://sli.dev/guide/component) -- custom component patterns (HIGH confidence)
- [MCP Best Practices (Nearform)](https://nearform.com/digital-community/implementing-model-context-protocol-mcp-tips-tricks-and-pitfalls/) -- stdio logging rules (MEDIUM confidence)
- [Railway Postgres + Drizzle Template](https://railway.com/deploy/xata-postgresql-nodejs-drizzle) -- deployment patterns (MEDIUM confidence)
