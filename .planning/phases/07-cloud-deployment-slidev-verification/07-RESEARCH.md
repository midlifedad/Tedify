# Phase 7: Cloud Deployment & Slidev Verification - Research

**Researched:** 2026-03-13
**Domain:** Cloud deployment (Railway + Postgres + Cloudflare R2), Slidev feature verification (presenter mode, PDF export, transitions)
**Confidence:** HIGH

## Summary

Phase 7 completes the Tedify MVP by deploying the application to the cloud at tedify.app and verifying that all inherited Slidev features work correctly with Tedify's generated slides. The architecture was designed for this moment from Phase 1: PGLite uses the same Postgres dialect as production, so cloud deployment is a connection factory swap (PGLite to postgres.js) plus a StorageAdapter swap (LocalFS to S3/R2). No schema rewriting, no query changes, no business logic modifications.

The three sub-domains are: (1) production database via `postgres` (postgres.js) with `drizzle-orm/postgres-js`, sharing the existing `pgTable` schema; (2) S3-compatible object storage via `@aws-sdk/client-s3` pointed at Cloudflare R2 (zero egress fees, 10 GB free tier); and (3) Slidev feature verification -- presenter mode, PDF export via Playwright, transitions/animations/dark mode -- all of which are inherited from Slidev and need verification, not implementation.

**Primary recommendation:** Implement the cloud database and S3 storage adapters first (Plan 07-01), deploy to Railway with custom domain second (Plan 07-02), and verify Slidev features last (Plan 07-03) since verification requires a working local Slidev server but not necessarily a cloud deployment.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DEPL-02 | Application runs in cloud with production Postgres and S3-compatible object storage (Cloudflare R2) | postgres.js driver with drizzle-orm/postgres-js shares same pgTable schema; S3Adapter implements StorageAdapter interface using @aws-sdk/client-s3 pointed at R2 endpoint |
| DEPL-03 | Single-user cloud instance deployed and accessible at tedify.app | Railway deployment with Nixpacks/Dockerfile, custom domain via CNAME, environment variables for DATABASE_URL and R2 credentials |
| SLVD-01 | Presenter mode works with generated slides (speaker notes, slide preview, remote sync) | Slidev built-in at /presenter path; uses HTML comments for notes; syncs via same Vite dev server; needs verification with manifest-generated slides.md |
| SLVD-02 | Presentations can be exported to PDF via Playwright | Slidev CLI `slidev export` or programmatic `exportSlides()` from @slidev/cli; requires playwright-chromium; needs tedify export command |
| SLVD-03 | Slides support transitions, click animations, code highlighting (Shiki), and dark mode | All inherited from Slidev via per-slide frontmatter; code highlighting via Shiki is built-in; dark mode toggled in UI; verification only |
</phase_requirements>

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `postgres` | ^3.4.0 | Production Postgres client | Fastest pure-JS Postgres driver; no native addons; Drizzle's recommended postgres.js driver |
| `drizzle-orm` | ^0.45.0 | ORM (postgres-js driver) | Already used for PGLite; `drizzle-orm/postgres-js` shares same `pgTable` schema definitions |
| `@aws-sdk/client-s3` | ^3.700.0 | S3-compatible object storage client | Official AWS SDK v3; works with Cloudflare R2 by changing endpoint URL |
| `playwright-chromium` | latest | PDF export rendering engine | Required by Slidev's export system; chromium-only (not full playwright) |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `hono/secure-headers` | (bundled with hono) | CSP header middleware | Configure `frame-src https://docs.google.com` for Google Slides embeds |
| `@slidev/cli` | ~52.12.0 | Export/build programmatic API | Already a devDependency; provides `exportSlides()` and `resolveOptions()` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `postgres` (postgres.js) | `pg` (node-postgres) | postgres.js is pure JS, no native addons, better ESM support; pg requires native builds which complicate Railway deployment |
| Cloudflare R2 | AWS S3 | R2 has zero egress fees and 10 GB free tier; S3 charges per GB out; same SDK either way |
| Railway | Fly.io, Render | Railway already used by Swarmify; Postgres addon built-in; monorepo support via Nixpacks |

**Installation:**
```bash
pnpm add postgres @aws-sdk/client-s3 --filter @tedify/core
pnpm add -D playwright-chromium
```

## Architecture Patterns

### Recommended Project Structure

No new packages needed. Changes go into existing packages:

```
packages/
├── core/
│   ├── src/
│   │   ├── db/
│   │   │   └── connection.ts     # ADD: cloud mode branch with postgres.js
│   │   ├── storage/
│   │   │   ├── adapter.ts        # EXISTS: StorageAdapter interface (unchanged)
│   │   │   ├── local-fs.ts       # EXISTS: LocalFSAdapter (unchanged)
│   │   │   └── s3.ts             # ADD: S3Adapter implementing StorageAdapter
│   │   └── index.ts              # ADD: export S3Adapter
├── server/
│   ├── src/
│   │   ├── app.ts                # MODIFY: add secureHeaders middleware with CSP
│   │   ├── lib/
│   │   │   └── context.ts        # MODIFY: detect cloud mode, use postgres.js + S3Adapter
│   │   └── index.ts              # EXISTS: unchanged (already uses PORT env var)
├── cli/
│   ├── src/
│   │   ├── commands/
│   │   │   └── export.ts         # ADD: tedify export command wrapping Slidev export
│   │   └── lib/
│   │       └── context.ts        # MODIFY: detect cloud mode for CLI
```

### Pattern 1: Database Connection Factory (Dual Mode)

**What:** Extend `createDatabase()` to support cloud mode via postgres.js driver.
**When to use:** Always -- the factory pattern is already in place from Phase 1.
**Example:**

```typescript
// packages/core/src/db/connection.ts
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = ReturnType<typeof drizzlePglite<typeof schema>>
  | ReturnType<typeof drizzlePostgres<typeof schema>>;

export function createDatabase(config: DatabaseConfig): Database {
  if (config.mode === 'local') {
    const dataDir = config.dataDir ?? './data/pglite';
    fs.mkdirSync(dataDir, { recursive: true });
    const client = new PGlite(dataDir);
    return drizzlePglite({ client, schema });
  }

  // Cloud mode: production Postgres via postgres.js
  if (!config.url) {
    throw new Error('Cloud mode requires a database URL');
  }
  const client = postgres(config.url, { ssl: 'prefer' });
  return drizzlePostgres({ client, schema });
}
```

**Key insight:** Both `drizzle-orm/pglite` and `drizzle-orm/postgres-js` accept the same `pgTable` schema definitions. The `Database` type is a union -- all Drizzle query methods (select, insert, update, delete) work identically on both.

### Pattern 2: S3 Storage Adapter

**What:** Implement the existing `StorageAdapter` interface for Cloudflare R2.
**When to use:** Cloud mode deployment.
**Example:**

```typescript
// packages/core/src/storage/s3.ts
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import type { StorageAdapter } from './adapter';
import { ASSET_URL_PREFIX } from './adapter';

export interface S3AdapterConfig {
  bucket: string;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl?: string; // e.g., https://assets.tedify.app
}

export class S3Adapter implements StorageAdapter {
  private client: S3Client;
  private bucket: string;
  private publicUrl: string;

  constructor(config: S3AdapterConfig) {
    this.bucket = config.bucket;
    this.publicUrl = config.publicUrl ?? `https://${config.bucket}.r2.dev`;
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  getPresPath(presId: string): string {
    return `presentations/${presId}`;
  }

  async writeFile(presId: string, relativePath: string, content: string): Promise<void> {
    const key = `presentations/${presId}/${relativePath}`;
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: content,
      ContentType: 'text/markdown; charset=utf-8',
    }));
  }

  async readFile(presId: string, relativePath: string): Promise<string> {
    const key = `presentations/${presId}/${relativePath}`;
    const result = await this.client.send(new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    }));
    return await result.Body!.transformToString('utf-8');
  }

  async deleteFile(presId: string, relativePath: string): Promise<void> {
    const key = `presentations/${presId}/${relativePath}`;
    await this.client.send(new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    }));
  }

  async exists(presId: string, relativePath: string): Promise<boolean> {
    try {
      await this.readFile(presId, relativePath);
      return true;
    } catch {
      return false;
    }
  }

  async listFiles(presId: string, directory: string): Promise<string[]> {
    const prefix = `presentations/${presId}/${directory}/`;
    const result = await this.client.send(new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: prefix,
    }));
    return (result.Contents ?? [])
      .map(obj => obj.Key!.slice(prefix.length))
      .filter(name => name.length > 0);
  }

  resolveAssetUrl(presId: string, assetRef: string): string {
    if (!assetRef.startsWith(ASSET_URL_PREFIX)) {
      return assetRef;
    }
    const withoutPrefix = assetRef.slice(ASSET_URL_PREFIX.length);
    const presPrefix = presId + '/';
    const remainder = withoutPrefix.startsWith(presPrefix)
      ? withoutPrefix.slice(presPrefix.length)
      : withoutPrefix;
    return `${this.publicUrl}/presentations/${presId}/assets/${remainder}`;
  }
}
```

### Pattern 3: Mode Detection via Environment Variables

**What:** Use `TEDIFY_MODE` environment variable to select local vs cloud.
**When to use:** In every context.ts initialization.

```typescript
// Pattern for server/src/lib/context.ts and cli/src/lib/context.ts
const mode = (process.env['TEDIFY_MODE'] ?? 'local') as 'local' | 'cloud';

if (mode === 'cloud') {
  const db = createDatabase({ mode: 'cloud', url: process.env['DATABASE_URL']! });
  const storage = new S3Adapter({
    bucket: process.env['R2_BUCKET']!,
    accountId: process.env['R2_ACCOUNT_ID']!,
    accessKeyId: process.env['R2_ACCESS_KEY_ID']!,
    secretAccessKey: process.env['R2_SECRET_ACCESS_KEY']!,
    publicUrl: process.env['R2_PUBLIC_URL'],
  });
  return { db, storage };
} else {
  // existing local mode logic
}
```

### Pattern 4: CSP Headers for Google Slides Embeds

**What:** Configure Content-Security-Policy `frame-src` to allow Google Slides iframes.
**When to use:** In the Hono app factory.

```typescript
// packages/server/src/app.ts
import { secureHeaders } from 'hono/secure-headers';

app.use('*', secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:'],
    frameSrc: ["'self'", 'https://docs.google.com'],
    connectSrc: ["'self'", 'wss:', 'ws:'],
  },
}));
```

**Note:** `unsafe-inline` and `unsafe-eval` are needed because Slidev/Vue uses dynamic script evaluation for slide rendering. This is acceptable for a single-user app.

### Pattern 5: Slidev PDF Export Command

**What:** Add a `tedify export <id>` CLI command wrapping Slidev's export API.
**When to use:** SLVD-02 verification.

```typescript
// packages/cli/src/commands/export.ts
import { Command } from 'commander';
import path from 'node:path';
import { getPresentation, generateManifest } from '@tedify/core';
import { getContext } from '../lib/context.js';

export function createExportCommand(): Command {
  return new Command('export')
    .description('Export a presentation to PDF')
    .argument('<id>', 'Presentation ID')
    .option('--output <path>', 'Output file path')
    .option('--with-clicks', 'Export click animations as separate pages', false)
    .action(async (id, opts) => {
      const { db, storage } = await getContext();
      const pres = await getPresentation(db, id);
      if (!pres) throw new Error(`Presentation not found: ${id}`);

      await generateManifest(db, storage, id);
      const presDir = storage.getPresPath(id);
      const entry = path.resolve(presDir, 'slides.md');

      const { resolveOptions } = await import('@slidev/cli');
      const options = await resolveOptions({ entry }, 'export');

      // Slidev export needs a dev server running
      const { exportSlides } = await import('@slidev/cli');
      const output = opts.output ?? `${pres.title.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`;

      await exportSlides({
        total: options.data.slides.length,
        slides: options.data.slides,
        port: 12445,
        format: 'pdf',
        output,
        withClicks: opts.withClicks,
      });

      console.log(`Exported to: ${output}`);
    });
}
```

### Anti-Patterns to Avoid

- **Do NOT fork or modify Slidev internals** -- presenter mode, PDF export, transitions are all inherited features. Verify they work, do not reimplement.
- **Do NOT use `pg` (node-postgres)** -- requires native compilation which complicates Railway deployment; postgres.js is pure JavaScript.
- **Do NOT store R2 credentials in code** -- use Railway environment variables, never hardcode.
- **Do NOT run drizzle-kit push in cloud mode** -- use `drizzle-kit migrate` with pre-generated SQL migrations for production Postgres. `push` is for development only.
- **Do NOT serve Slidev dev server in cloud** -- the Slidev dev server is for local development. In cloud mode, the dashboard UI (Vue SPA) is served as static files from the Hono server. Slidev features like presenter mode and PDF export are local-only developer tools.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| S3 client | Custom HTTP client for R2 | `@aws-sdk/client-s3` | Handles signing, retries, streaming, multipart; R2 is S3-compatible |
| PDF export | Custom Puppeteer/Playwright script | Slidev's `exportSlides()` | Handles click animations, wait timing, slide dimensions, dark mode |
| CSP headers | Manual header strings | Hono `secureHeaders()` middleware | Handles nonce generation, directive formatting, report-uri |
| Postgres connection | Raw `pg` client | `drizzle-orm/postgres-js` with `postgres` package | Connection pooling, prepared statements, SSL, same query API as PGLite |
| Database migrations | Raw SQL files | `drizzle-kit migrate` | Generates migration SQL from schema diff; rollback support |

**Key insight:** The entire Phase 7 is about wiring existing libraries and adapters. There is no new business logic to write -- only adapter implementations that conform to existing interfaces.

## Common Pitfalls

### Pitfall 1: Drizzle Database Type Union

**What goes wrong:** `drizzle-orm/pglite` and `drizzle-orm/postgres-js` return slightly different TypeScript types. Passing a PGLite database instance to code expecting a postgres.js instance causes type errors.
**Why it happens:** The `drizzle()` function from each driver module has different generics.
**How to avoid:** Define `Database` as a union type or use `any` cast at the factory boundary. All downstream code uses the Drizzle query builder which is identical across drivers. The existing operations code accepts `Database` as a parameter -- ensure this type alias covers both variants.
**Warning signs:** TypeScript errors in operations files that previously compiled fine.

### Pitfall 2: postgres.js Prepared Statements in Serverless

**What goes wrong:** postgres.js uses prepared statements by default. Some managed Postgres providers (e.g., connection poolers like PgBouncer) reject prepared statements in transaction mode.
**Why it happens:** PgBouncer in transaction mode cannot track prepared statement lifecycle across connections.
**How to avoid:** If Railway's Postgres uses a connection pooler, pass `{ prepare: false }` to the postgres constructor. Direct connections (no pooler) work fine with prepared statements.
**Warning signs:** "prepared statement does not exist" errors at runtime.

### Pitfall 3: R2 Eventual Consistency for ListObjects

**What goes wrong:** After writing a file to R2, an immediate `ListObjectsV2` call might not include the new file.
**Why it happens:** R2 (like S3) has eventual consistency for list operations (though strong consistency for individual object GET/PUT).
**How to avoid:** For the generation pipeline, read individual files by key (strongly consistent) rather than listing directory contents. The `listFiles()` method in S3Adapter is used rarely (primarily for cleanup) and can tolerate brief inconsistency.
**Warning signs:** Missing files in list results immediately after write.

### Pitfall 4: Slidev Export Requires a Running Server

**What goes wrong:** `exportSlides()` from `@slidev/cli` needs Playwright to connect to a Vite dev server to render slides. If no server is running, the export hangs or fails.
**Why it happens:** Slidev export works by starting a temporary Vite server, opening Playwright, navigating to each slide, and taking screenshots/PDFs.
**How to avoid:** The `slidev export` CLI command handles server lifecycle automatically. When using the programmatic API, either use the CLI command via `child_process.exec` or ensure the export function starts its own server (which it does internally when called correctly).
**Warning signs:** Playwright timeout errors during export.

### Pitfall 5: Asset URL Resolution in Cloud Mode

**What goes wrong:** Asset URLs like `/@tedify-assets/pres-id/images/hero.png` that resolve to local filesystem paths in local mode need to resolve to R2 public URLs in cloud mode.
**Why it happens:** The `resolveAssetUrl()` method produces different output per adapter, but the generation pipeline needs to embed these URLs in the slides.md content.
**How to avoid:** The StorageAdapter interface already defines `resolveAssetUrl()`. The S3Adapter must return full HTTPS URLs to the R2 public bucket. Ensure the R2 bucket has a public access policy or custom domain configured.
**Warning signs:** Broken images in cloud-served presentations.

### Pitfall 6: Railway Monorepo Build Configuration

**What goes wrong:** Railway detects each package in a pnpm monorepo as a separate service, deplying unnecessary packages.
**Why it happens:** Railway's auto-detection scans package.json files in all workspace directories.
**How to avoid:** Configure a single Railway service with the root directory pointing to the monorepo root. Set build command to `pnpm install && pnpm build:dashboard && pnpm --filter @tedify/server build` and start command to `pnpm --filter @tedify/server start`. Use watch paths to only trigger deploys on relevant changes.
**Warning signs:** Multiple Railway services created, or builds failing because they run in a subdirectory without access to workspace dependencies.

### Pitfall 7: Database Migration Strategy (Push vs Migrate)

**What goes wrong:** Using `drizzle-kit push` in production can cause data loss if schema changes involve column removals or type changes.
**Why it happens:** `push` applies schema diffs directly without generating migration files. It is designed for development, not production.
**How to avoid:** Generate SQL migration files with `drizzle-kit generate`, review them, commit to git, and apply with `drizzle-kit migrate` in production. The existing PGLite local setup uses `pushSchema()` from `drizzle-kit/api` which is fine for development but must NOT be used for cloud Postgres.
**Warning signs:** Data loss after schema changes in cloud.

## Code Examples

### Environment Variables for Cloud Mode

```bash
# Railway environment variables
TEDIFY_MODE=cloud
DATABASE_URL=postgresql://user:pass@host:5432/tedify
R2_BUCKET=tedify-assets
R2_ACCOUNT_ID=abc123
R2_ACCESS_KEY_ID=xxx
R2_SECRET_ACCESS_KEY=yyy
R2_PUBLIC_URL=https://assets.tedify.app
PORT=3100
```

### Railway Configuration

```json
// railway.json (at monorepo root)
{
  "$schema": "https://railway.com/railway.schema.json",
  "build": {
    "builder": "NIXPACKS",
    "buildCommand": "pnpm install && pnpm build:dashboard && pnpm --filter @tedify/server build"
  },
  "deploy": {
    "startCommand": "node packages/server/dist/index.js",
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 5
  }
}
```

### Slidev Presenter Mode Verification

Presenter mode is accessed at `http://localhost:<port>/presenter`. Speaker notes are HTML comments in slide Markdown:

```markdown
---
layout: default
---

# My Slide Title

Content here.

<!--
These are speaker notes.
They appear in presenter mode but not in the main presentation.
-->
```

Verification steps:
1. `tedify serve <id>` starts Slidev dev server
2. Navigate to `http://localhost:3030/presenter`
3. Verify: current slide, next slide preview, speaker notes panel visible
4. Verify: navigating in presenter mode syncs the main window
5. Verify: `--remote` flag enables remote access for external presenter

### Slidev Dark Mode Verification

Dark mode is toggled via the Slidev UI navigation bar. No code changes needed. Verify it works with Tedify-generated slides.

### Slidev Transitions Verification

Transitions are specified in per-slide frontmatter:

```markdown
---
transition: slide-left
---

# Slide with transition
```

Click animations use the `v-click` directive:

```markdown
---
---

# Progressive Reveal

<v-click>

First point appears on click.

</v-click>

<v-click>

Second point appears on next click.

</v-click>
```

### Slidev Code Highlighting Verification

Slidev uses Shiki for code highlighting. Fenced code blocks work automatically:

````markdown
```typescript {1-3|5-7}
// Line highlighting with click steps
const a = 1;
const b = 2;

// These lines appear on second click
const c = a + b;
console.log(c);
```
````

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `pg` (node-postgres) with native bindings | `postgres` (postgres.js) pure JS | 2024+ | No native compilation needed; simpler deployment |
| AWS SDK v2 (monolithic) | AWS SDK v3 (modular) | 2023+ | Only import `@aws-sdk/client-s3`, not entire AWS SDK |
| Manual CSP header strings | Hono `secureHeaders()` middleware | Hono 4.x | Type-safe CSP configuration |
| `drizzle-kit push` for all environments | `drizzle-kit generate` + `drizzle-kit migrate` for production | Best practice | Safe production migrations with rollback |
| Nixpacks (Railway default) | Nixpacks or Dockerfile (both supported) | 2025+ | Nixpacks auto-detects pnpm; Dockerfile gives more control |

**Deprecated/outdated:**
- `drizzle-kit push` for production databases -- use `generate` + `migrate` instead
- AWS SDK v2 (`aws-sdk` monolithic package) -- use v3 modular imports
- `@slidev/cli` export via CLI only -- programmatic `exportSlides()` API now available

## Open Questions

1. **Slidev Dev Server in Cloud**
   - What we know: Slidev's dev server (Vite) is designed for local development. In cloud mode, the dashboard SPA is served as static files. Presenter mode and PDF export are Slidev dev server features.
   - What's unclear: Whether presenter mode and PDF export are relevant in cloud mode, or only in local development mode.
   - Recommendation: Treat presenter mode and PDF export as local-only features (SLVD-01, SLVD-02). The cloud deployment serves the dashboard UI and API. Users run `tedify serve` locally for presenting and exporting. This aligns with the single-user MVP scope.

2. **R2 Public Bucket vs Custom Domain**
   - What we know: R2 buckets can be accessed via `<bucket>.r2.dev` subdomain or a custom domain. Custom domains require Cloudflare DNS.
   - What's unclear: Whether tedify.app DNS is on Cloudflare (needed for R2 custom domain) or another registrar.
   - Recommendation: Start with the default `<bucket>.r2.dev` public URL. Add a custom domain (e.g., `assets.tedify.app`) later if the domain is on Cloudflare DNS.

3. **Database Migration for First Cloud Deploy**
   - What we know: Local PGLite uses `pushSchema()` to create tables on startup. Cloud Postgres needs a proper migration.
   - What's unclear: Whether to use `drizzle-kit push` for the initial schema creation (acceptable for first deploy of empty DB) or generate migration files.
   - Recommendation: Use `drizzle-kit push` for the initial empty database setup, then switch to `drizzle-kit generate` + `drizzle-kit migrate` for all subsequent schema changes. Document this in the deployment runbook.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 3.2 |
| Config file | `vitest.config.ts` (root) |
| Quick run command | `pnpm test` |
| Full suite command | `pnpm test` |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DEPL-02 | Cloud DB connection via postgres.js works | unit | `pnpm test -- packages/core/src/db/__tests__/cloud-connection.test.ts` | Wave 0 |
| DEPL-02 | S3Adapter implements StorageAdapter correctly | unit | `pnpm test -- packages/core/src/storage/__tests__/s3-adapter.test.ts` | Wave 0 |
| DEPL-02 | Context detects cloud mode from env vars | unit | `pnpm test -- packages/server/src/__tests__/cloud-context.test.ts` | Wave 0 |
| DEPL-03 | Server starts and responds to health check | smoke | `curl https://tedify.app/api/health` | manual-only (requires deployment) |
| SLVD-01 | Presenter mode accessible at /presenter | manual-only | N/A | manual-only (requires browser + Slidev dev server) |
| SLVD-02 | PDF export produces valid file | integration | `pnpm test -- packages/cli/src/__tests__/export.test.ts` | Wave 0 |
| SLVD-03 | Transitions/clicks/code highlighting render | manual-only | N/A | manual-only (requires visual verification in browser) |

### Sampling Rate

- **Per task commit:** `pnpm test`
- **Per wave merge:** `pnpm test` (full 299+ test suite)
- **Phase gate:** Full suite green + manual Slidev verification checklist

### Wave 0 Gaps

- [ ] `packages/core/src/storage/s3.ts` -- S3Adapter implementation
- [ ] `packages/core/src/storage/__tests__/s3-adapter.test.ts` -- S3Adapter unit tests (mock @aws-sdk/client-s3)
- [ ] `packages/core/src/db/__tests__/cloud-connection.test.ts` -- postgres.js connection factory test
- [ ] `packages/server/src/__tests__/cloud-context.test.ts` -- cloud mode context initialization test
- [ ] `packages/cli/src/commands/export.ts` -- tedify export command
- [ ] `packages/cli/src/__tests__/export.test.ts` -- export command test (mock Slidev export)

## Sources

### Primary (HIGH confidence)
- [Drizzle ORM - PostgreSQL setup](https://orm.drizzle.team/docs/get-started-postgresql) -- postgres.js driver installation, connection code, schema sharing
- [Drizzle ORM - PGLite](https://orm.drizzle.team/docs/connect-pglite) -- confirms same pgTable schema works across PGLite and postgres.js
- [Cloudflare R2 - AWS SDK v3](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/) -- complete Node.js code for R2 with @aws-sdk/client-s3
- [Cloudflare R2 - S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/) -- supported S3 operations
- [Slidev - Exporting](https://sli.dev/guide/exporting) -- PDF export via Playwright, CLI options, programmatic API
- [Slidev - Presenter Mode](https://sli.dev/guide/presenter-mode) -- /presenter path, speaker notes, remote sync
- [Slidev - Features](https://sli.dev/features/) -- transitions, click animations, code highlighting, dark mode
- [Hono - Secure Headers](https://hono.dev/docs/middleware/builtin/secure-headers) -- CSP configuration with frameSrc directive
- [Railway - Deploying Monorepos](https://docs.railway.com/guides/monorepo) -- pnpm workspace support, build commands
- [Railway - Custom Domains](https://docs.railway.com/networking/domains) -- CNAME setup, SSL certificates

### Secondary (MEDIUM confidence)
- [Slidev CLI source](https://github.com/slidevjs/slidev/blob/main/packages/slidev/node/cli.ts) -- exportSlides, resolveOptions function signatures
- [Slidev Export System docs](https://tessl.io/registry/tessl/npm-slidev--cli/52.1.0/files/docs/export-system.md) -- programmatic export API details
- [Railway - Express deployment guide](https://docs.railway.com/guides/express) -- Node.js deployment patterns

### Tertiary (LOW confidence)
- Slidev programmatic export API (`exportSlides()`) -- documented in source code but not in official user-facing docs; may change between versions

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- postgres.js + drizzle-orm/postgres-js and @aws-sdk/client-s3 for R2 are verified via official documentation
- Architecture: HIGH -- StorageAdapter interface and createDatabase() factory already exist and are designed for this exact swap
- Pitfalls: HIGH -- all pitfalls verified against official docs (Drizzle migration strategy, R2 consistency model, postgres.js prepared statements)
- Slidev verification: MEDIUM -- presenter mode and PDF export are documented features but programmatic API details come from source code, not stable docs

**Research date:** 2026-03-13
**Valid until:** 2026-04-13 (stable -- all libraries are mature)
