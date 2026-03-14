# Phase 2: Generation Pipeline & CLI - Research

**Researched:** 2026-03-14
**Domain:** Slidev generation pipeline, CLI framework, file watching, dev server orchestration
**Confidence:** HIGH

## Summary

Phase 2 bridges the data layer (Phase 1) with user-facing interaction: a generation pipeline that composes per-slide Markdown files into Slidev-renderable output, a CLI for all CRUD operations, and a `serve` command to launch the Slidev dev server. The critical architectural decision is whether to concatenate per-slide files into a monolithic `slides.md` or to generate a manifest `slides.md` that uses Slidev's native `src:` frontmatter import to reference individual files. Research confirms the `src:` import approach is correct -- it eliminates the infinite HMR loop problem entirely, leverages Slidev's built-in HMR for external files, preserves per-slide frontmatter naturally, and keeps the generation pipeline trivially fast (string template, not file concatenation).

For the CLI, Commander.js v14 is the standard choice: 35M+ weekly downloads, zero dependencies, 180KB, native TypeScript types, and `.addCommand()` for the modular noun-verb registration pattern required for Phase 4/5 extensibility. Citty (UnJS) was considered but has a much smaller ecosystem and its lazy-loading benefit is unnecessary for a CLI with under 20 commands.

The `tedify serve` command should use Slidev's programmatic `createServer` + `resolveOptions` API from `@slidev/cli` rather than spawning a child process, giving direct control over port, entry file, and server lifecycle.

**Primary recommendation:** Use Slidev's native `src:` frontmatter import in a generated manifest `slides.md`, Commander.js v14 for the CLI with `.addCommand()` registration, and `@slidev/cli`'s programmatic API for the dev server.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| GEN-01 | Per-slide Markdown files compose into a single slides.md in database-defined order | Manifest `slides.md` uses `src:` frontmatter pointing to per-slide files in DB order; generation = template string assembly |
| GEN-02 | Slide changes trigger regeneration without infinite HMR loop | `src:` import eliminates loop: Slidev watches imported files natively; manifest only rewrites on add/remove/reorder (not content edits) |
| GEN-03 | Generation completes in under 50ms for 50 slides | Manifest generation is string concatenation of ~50 `src:` entries; trivially sub-millisecond |
| GEN-04 | Generation preserves per-slide frontmatter (layout, transition, class, clicks) | Frontmatter lives in individual slide files, not the manifest; Slidev reads it directly from each file |
| CLI-01 | CLI commands use noun-verb pattern with modular command registration | Commander.js `.addCommand()` + separate command modules per noun (presentation, slide) |
| CLI-02 | All CLI commands support --json flag with consistent envelope format | Global `--json` option on program; output formatter wraps all results in `{ ok, data, error }` envelope |
| PRES-08 | `tedify serve <id>` starts Slidev dev server | `@slidev/cli` programmatic API: `resolveOptions()` + `createServer()` with presentation's slides.md as entry |
| ASSET-01 | Asset URLs use canonical `/@tedify-assets/` scheme | Already implemented in Phase 1 StorageAdapter; generation pipeline passes through asset URLs unchanged in per-slide files |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| commander | ^14.0.0 | CLI framework | 35M weekly downloads, 0 deps, 180KB, native TS types, `.addCommand()` for modular registration |
| @slidev/cli | ~52.12.0 | Slidev dev server (programmatic) | Already pinned in root package.json; provides `createServer` + `resolveOptions` API |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| picocolors | ^1.0.0 | Terminal colors for CLI output | Human-readable CLI output (not JSON mode) |
| @tedify/core | workspace:* | Data layer operations | All CLI commands delegate to core operations |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Commander.js | Citty (UnJS) | Citty has lazy subcommand loading but tiny ecosystem (1K stars vs 26K), less community precedent |
| Commander.js | Yargs | Yargs is heavier (850KB, 7 deps), more complex API, middleware overkill for this use case |
| Manifest `src:` import | File concatenation | Concatenation requires write-lock + content hash to prevent HMR loops; `src:` import eliminates the problem entirely |
| Programmatic API | `child_process.spawn('slidev')` | Spawn approach loses lifecycle control, port management, and error handling granularity |

**Installation:**
```bash
pnpm add -F @tedify/cli commander picocolors
```

## Architecture Patterns

### Recommended Project Structure
```
packages/
  cli/
    package.json
    tsconfig.json
    src/
      index.ts              # Entry point: program definition + parse
      bin.ts                 # #!/usr/bin/env node shebang entry
      commands/
        presentation.ts     # `tedify presentation <verb>` subcommand group
        slide.ts             # `tedify slide <verb>` subcommand group
        serve.ts             # `tedify serve <id>` command
      lib/
        output.ts            # JSON/human output formatter
        context.ts           # DB + storage initialization (shared across commands)
      types.ts               # CLI-specific types
  core/
    src/
      generation/
        generate.ts          # Manifest slides.md generator
        watch.ts             # File watcher for regeneration on add/remove/reorder
      index.ts               # Add generation exports
```

### Pattern 1: Manifest-Based Generation (NOT Concatenation)

**What:** Generate a `slides.md` manifest file that uses Slidev's native `src:` frontmatter import to reference individual per-slide Markdown files. The manifest defines slide order; content lives in individual files.

**When to use:** Always. This is the only generation strategy.

**Why not concatenation:** Concatenating files into `slides.md` means any content edit triggers a full-file rewrite. The Slidev file watcher sees the change, triggers HMR. If the app writes back (e.g., from a save), it loops. The `src:` import approach means Slidev watches individual slide files directly -- content edits never touch the manifest. The manifest only changes on structural operations (add, remove, reorder).

**Example manifest (generated `slides.md`):**
```markdown
---
theme: default
title: My Presentation
---

---
src: ./slides/a1b2c3d4.md
---

---
src: ./slides/e5f6g7h8.md
---

---
src: ./slides/i9j0k1l2.md
---
```

**Example per-slide file (`slides/a1b2c3d4.md`):**
```markdown
---
layout: cover
transition: fade
class: text-center
---

# Welcome to My Presentation

Introduction slide with full frontmatter preserved.
```

**Key insight:** Per-slide frontmatter (layout, transition, clicks, class, etc.) lives in the individual slide files, NOT in the manifest's `src:` entry. Slidev reads frontmatter from the imported file directly. The manifest can optionally override frontmatter via inline properties that merge with the imported file's frontmatter (inline takes priority), but Tedify should NOT do this -- let the slide file be the single source of truth.

### Pattern 2: Modular CLI Command Registration

**What:** Each noun (presentation, slide) is a separate module that creates and configures a `Command` instance. The main entry file imports and registers them with `.addCommand()`.

**When to use:** All CLI command definitions.

**Example:**
```typescript
// commands/presentation.ts
import { Command } from 'commander';
import { formatOutput } from '../lib/output.js';

export function createPresentationCommand(): Command {
  const cmd = new Command('presentation')
    .description('Manage presentations');

  cmd
    .command('create')
    .description('Create a new presentation')
    .requiredOption('--title <title>', 'Presentation title')
    .option('--description <desc>', 'Description')
    .option('--theme <theme>', 'Slidev theme', 'default')
    .action(async (opts) => {
      const { db, storage } = await getContext();
      const result = await createPresentation(db, storage, {
        title: opts.title,
        description: opts.description,
        theme: opts.theme,
      });
      formatOutput(result, cmd);
    });

  cmd
    .command('list')
    .description('List all presentations')
    .action(async () => {
      const { db } = await getContext();
      const result = await listPresentations(db);
      formatOutput(result, cmd);
    });

  // ... more verbs

  return cmd;
}

// index.ts
import { Command } from 'commander';
import { createPresentationCommand } from './commands/presentation.js';
import { createSlideCommand } from './commands/slide.js';
import { createServeCommand } from './commands/serve.js';

const program = new Command()
  .name('tedify')
  .description('Tedify presentation platform CLI')
  .version('0.1.0')
  .option('--json', 'Output as JSON');

program.addCommand(createPresentationCommand());
program.addCommand(createSlideCommand());
program.addCommand(createServeCommand());

program.parseAsync(process.argv);
```

### Pattern 3: JSON Output Envelope

**What:** Consistent structured output for all commands when `--json` flag is used.

**When to use:** Every command action.

**Example:**
```typescript
// lib/output.ts
interface JsonEnvelope<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export function formatOutput(data: unknown, cmd: Command): void {
  const isJson = cmd.parent?.opts().json ?? false;

  if (isJson) {
    const envelope: JsonEnvelope = { ok: true, data };
    process.stdout.write(JSON.stringify(envelope, null, 2) + '\n');
  } else {
    // Human-readable formatting
    renderHuman(data);
  }
}

export function formatError(error: Error, cmd: Command): void {
  const isJson = cmd.parent?.opts().json ?? false;

  if (isJson) {
    const envelope: JsonEnvelope = { ok: false, error: error.message };
    process.stdout.write(JSON.stringify(envelope, null, 2) + '\n');
    process.exit(1);
  } else {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}
```

### Pattern 4: Shared Context Initialization

**What:** Lazy-initialize database and storage once per CLI invocation, shared across all commands.

**When to use:** Every command that needs DB or storage access.

**Example:**
```typescript
// lib/context.ts
import { createDatabase, type Database } from '@tedify/core';
import { LocalFSAdapter } from '@tedify/core';
import type { StorageAdapter } from '@tedify/core';

let _db: Database | null = null;
let _storage: StorageAdapter | null = null;

export async function getContext(): Promise<{ db: Database; storage: StorageAdapter }> {
  if (!_db) {
    _db = createDatabase({ mode: 'local', dataDir: './data/pglite' });
    // Push schema on first use
    const schema = await import('@tedify/core/schema');
    const { pushSchema } = await import('drizzle-kit/api');
    const { apply } = await pushSchema(schema, _db as any);
    await apply();
  }
  if (!_storage) {
    _storage = new LocalFSAdapter('./data/presentations');
  }
  return { db: _db, storage: _storage };
}
```

### Anti-Patterns to Avoid

- **Concatenating slide files into slides.md:** Creates HMR loop risk. Use `src:` import manifest instead.
- **Putting business logic in CLI commands:** CLI is a thin wrapper. All logic lives in `@tedify/core`.
- **Hard-coding command list:** Use `.addCommand()` registration so Phase 4/5 can extend without merge conflicts.
- **Writing to stdout in commands:** All output goes through `formatOutput()` so `--json` works consistently.
- **Spawning Slidev as child process:** Use programmatic API for lifecycle control.
- **Global mutable state for DB/storage:** Use the context pattern (lazy singleton per process) to enable testing.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| CLI argument parsing | Custom argv parser | Commander.js | Edge cases in flag parsing, help generation, error messages |
| Slide file composition | Custom concatenation engine | Slidev `src:` import | Slidev already handles multi-file import, HMR, and frontmatter merging natively |
| Dev server | Custom Vite server wrapper | `@slidev/cli` `createServer()` | Slidev's server includes all plugins, parsers, and HMR handlers |
| Terminal colors | ANSI escape codes | picocolors | Cross-platform, no-dependency color support |
| Frontmatter parsing | Custom YAML parser | Let Slidev handle it | Frontmatter is read by Slidev from individual slide files; Tedify never needs to parse it |

**Key insight:** The generation pipeline is deliberately thin -- it generates a manifest file (string template) and lets Slidev do all the heavy lifting of parsing frontmatter, resolving layouts, and handling HMR.

## Common Pitfalls

### Pitfall 1: HMR Infinite Loop from File Concatenation
**What goes wrong:** If you concatenate all slides into `slides.md`, any content edit triggers a rewrite of `slides.md`. Slidev's Vite watcher detects the change, triggers HMR, which may trigger another rewrite cycle.
**Why it happens:** The generated output file is also the watched input file.
**How to avoid:** Use the `src:` import manifest pattern. The manifest (`slides.md`) only changes on structural operations (add/remove/reorder). Content edits happen in individual slide files, which Slidev watches independently.
**Warning signs:** Browser reloading continuously, filesystem events firing in rapid succession.

### Pitfall 2: Headmatter vs Per-Slide Frontmatter Confusion
**What goes wrong:** The first frontmatter block in `slides.md` is "headmatter" -- it configures the entire deck (theme, title, fonts, etc.), NOT just the first slide. Treating it as slide frontmatter breaks the deck configuration.
**Why it happens:** Slidev distinguishes headmatter (deck-level config) from per-slide frontmatter.
**How to avoid:** The generated manifest's first block is ALWAYS headmatter with deck-level properties (theme, title). Per-slide frontmatter lives in the individual slide files imported via `src:`.
**Warning signs:** Theme not applying, global settings being ignored.

### Pitfall 3: Frontmatter Merging Priority
**What goes wrong:** When using `src:` import, if the manifest entry also has inline frontmatter properties, those OVERRIDE the imported file's properties (inline = higher priority).
**Why it happens:** Slidev's documented merge behavior: inline frontmatter wins over imported file frontmatter.
**How to avoid:** Keep the manifest `src:` entries clean -- no additional frontmatter properties alongside `src:`. Let each slide file be the single source of truth for its own frontmatter.
**Warning signs:** Slide-level layout/transition settings being silently overridden.

### Pitfall 4: PGLite Initialization in CLI Context
**What goes wrong:** PGLite creates a filesystem-backed database. If the data directory doesn't exist or permissions are wrong, the CLI fails silently or with a cryptic error.
**Why it happens:** CLI may run from any working directory.
**How to avoid:** Use absolute paths or resolve relative to a known project root. Ensure `mkdirSync(dataDir, { recursive: true })` runs before PGLite init (already done in `createDatabase`). Consider a `TEDIFY_DATA_DIR` environment variable.
**Warning signs:** "ENOENT" errors, database appearing empty on every run.

### Pitfall 5: ESM Shebang + bin Entry
**What goes wrong:** The `#!/usr/bin/env node` shebang in a `.ts` file doesn't work directly. Need a compiled `.js` file or use `tsx` to run.
**Why it happens:** Node.js doesn't natively run `.ts` files.
**How to avoid:** Use `tsx` as the runtime in the bin shebang: `#!/usr/bin/env tsx` or compile to JS and point bin at the compiled output. For development, `tsx` is simpler. For production, compile.
**Warning signs:** "SyntaxError: Cannot use import statement" when running `tedify` directly.

### Pitfall 6: Commander.js Async Action Error Handling
**What goes wrong:** Unhandled promise rejections in async `.action()` handlers crash without useful output.
**Why it happens:** Commander.js v14 doesn't automatically catch async errors in all cases.
**How to avoid:** Wrap every `.action()` handler in try/catch with `formatError()`. Or use Commander's `.exitOverride()` + `.configureOutput()` for centralized error handling.
**Warning signs:** Stack traces printed to terminal in JSON mode, exit code 0 on errors.

## Code Examples

### Generation Pipeline: Manifest Builder
```typescript
// Source: Slidev docs (https://sli.dev/features/importing-slides)
// + Phase 1 codebase (listSlides, StorageAdapter)

import { listSlides, getPresentation } from './operations/slides.js';
import type { Database } from './db/connection.js';

export interface GenerateOptions {
  presentationId: string;
  db: Database;
  outputPath: string; // Path to write slides.md
}

export async function generateManifest(
  db: Database,
  storage: StorageAdapter,
  presentationId: string
): Promise<string> {
  const pres = await getPresentation(db, presentationId);
  if (!pres) throw new Error(`Presentation not found: ${presentationId}`);

  const slideRows = await listSlides(db, presentationId);

  // Build headmatter (deck-level config)
  const headmatter = [
    '---',
    `theme: ${pres.theme}`,
    `title: "${pres.title.replace(/"/g, '\\"')}"`,
    '---',
  ].join('\n');

  // Build src entries for each slide in DB order
  const slideEntries = slideRows.map((slide) => {
    return `\n---\nsrc: ./slides/${slide.markdownFilename}\n---`;
  });

  return headmatter + slideEntries.join('') + '\n';
}
```

### CLI Entry Point with Commander.js
```typescript
// Source: Commander.js docs (https://github.com/tj/commander.js)

#!/usr/bin/env tsx
import { Command } from 'commander';
import { createPresentationCommand } from './commands/presentation.js';
import { createSlideCommand } from './commands/slide.js';
import { createServeCommand } from './commands/serve.js';

const program = new Command()
  .name('tedify')
  .description('Tedify - Agentic presentation platform')
  .version('0.1.0')
  .option('--json', 'Output as structured JSON');

program.addCommand(createPresentationCommand());
program.addCommand(createSlideCommand());
program.addCommand(createServeCommand());

await program.parseAsync(process.argv);
```

### Serve Command with Slidev Programmatic API
```typescript
// Source: @slidev/cli API docs (https://tessl.io/registry/tessl/npm-slidev--cli/52.1.0)

import { Command } from 'commander';
import { createServer, resolveOptions } from '@slidev/cli';
import { getContext } from '../lib/context.js';
import { generateManifest } from '@tedify/core';

export function createServeCommand(): Command {
  return new Command('serve')
    .description('Start Slidev dev server for a presentation')
    .argument('<id>', 'Presentation ID')
    .option('--port <port>', 'Port number', '3030')
    .option('--open', 'Open browser automatically')
    .action(async (id, opts) => {
      const { db, storage } = await getContext();

      // Generate/update the manifest
      const presPath = storage.getPresPath(id);
      const manifest = await generateManifest(db, storage, id);
      await storage.writeFile(id, 'slides.md', manifest);

      // Start Slidev dev server
      const entry = `${presPath}/slides.md`;
      const options = await resolveOptions({ entry }, 'dev');
      const server = await createServer(options, {
        server: {
          port: parseInt(opts.port, 10),
          open: opts.open,
        },
      });
      await server.listen();

      console.log(`Serving presentation at http://localhost:${opts.port}`);
    });
}
```

### Regeneration on Structural Changes
```typescript
// When slides are added, removed, or reordered, regenerate the manifest.
// Content edits do NOT require regeneration -- Slidev watches individual files.

import { generateManifest } from './generation/generate.js';

// In @tedify/core operations, after structural changes:
export async function createSlideWithRegenerate(
  db: Database,
  storage: StorageAdapter,
  input: CreateSlideInput
): Promise<SlideRow> {
  const slide = await createSlide(db, storage, input);

  // Regenerate manifest (slide order changed)
  const manifest = await generateManifest(db, storage, input.presentationId);
  await storage.writeFile(input.presentationId, 'slides.md', manifest);

  return slide;
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single monolithic slides.md | Multi-file with `src:` import | Slidev v0.15.0 (2021) | Per-slide files + manifest eliminates HMR loops and enables structured editing |
| `child_process.exec('slidev dev')` | `import { createServer } from '@slidev/cli'` | Slidev ~v50+ (2024) | Programmatic control over dev server lifecycle |
| Commander.js v9 (CJS) | Commander.js v14 (ESM + TS) | 2025 | Native ESM, TypeScript declarations, 0 dependencies |

**Deprecated/outdated:**
- Slidev legacy docs (docs-legacy.sli.dev): Superseded by sli.dev
- Commander.js `.command('name', 'description')` external executable pattern: Use `.addCommand()` instead for TypeScript/ESM projects

## Open Questions

1. **Schema migration for CLI data directory**
   - What we know: PGLite stores data in a filesystem directory. CLI needs to know where this directory is.
   - What's unclear: Should we use `~/.tedify/` (global), `./data/` (project-local), or `TEDIFY_DATA_DIR` env var?
   - Recommendation: Default to `./data/pglite` (matches Phase 1 test pattern), allow `TEDIFY_DATA_DIR` override. This keeps everything project-local and predictable.

2. **When to regenerate the manifest**
   - What we know: Manifest only needs regeneration on structural changes (add/remove/reorder), not content edits.
   - What's unclear: Should regeneration be automatic (hooked into core operations) or explicit (CLI calls `generate` after each operation)?
   - Recommendation: Automatic. The core operations that change structure (createSlide, deleteSlide, reorderSlides, duplicateSlide) should trigger manifest regeneration. This keeps CLI thin and ensures consistency.

3. **Slidev `src:` import with headmatter-only slide file**
   - What we know: Slidev treats the first `---` block as headmatter for the entire deck.
   - What's unclear: When a slide file imported via `src:` has its own frontmatter, does Slidev treat it as headmatter for that file or as per-slide frontmatter?
   - Recommendation: Based on documentation, imported file frontmatter is treated as per-slide frontmatter (it merges, with inline taking priority). Verify empirically in Plan 02-01 with a test slide that has `layout: cover` and `transition: fade` frontmatter.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.x |
| Config file | `vitest.config.ts` (root workspace) |
| Quick run command | `pnpm test -- --run` |
| Full suite command | `pnpm test` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GEN-01 | Manifest generates correct `src:` entries in DB order | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "generates manifest"` | Wave 0 |
| GEN-02 | Content edits don't trigger manifest regeneration; structural changes do | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "regeneration"` | Wave 0 |
| GEN-03 | Generation under 50ms for 50 slides | unit (perf) | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "performance"` | Wave 0 |
| GEN-04 | Per-slide frontmatter preserved in individual files | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "frontmatter"` | Wave 0 |
| CLI-01 | Noun-verb commands execute correctly | integration | `pnpm test -- --run packages/cli/src/__tests__/commands.test.ts` | Wave 0 |
| CLI-02 | --json flag returns envelope format | integration | `pnpm test -- --run packages/cli/src/__tests__/output.test.ts` | Wave 0 |
| PRES-08 | `tedify serve` resolves presentation and starts server | unit (mock) | `pnpm test -- --run packages/cli/src/__tests__/serve.test.ts` | Wave 0 |
| ASSET-01 | Asset URLs pass through unchanged in generated manifest | unit | `pnpm test -- --run packages/core/src/generation/__tests__/generate.test.ts -t "asset"` | Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm test -- --run`
- **Per wave merge:** `pnpm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/core/src/generation/__tests__/generate.test.ts` -- covers GEN-01, GEN-02, GEN-03, GEN-04, ASSET-01
- [ ] `packages/cli/src/__tests__/commands.test.ts` -- covers CLI-01
- [ ] `packages/cli/src/__tests__/output.test.ts` -- covers CLI-02
- [ ] `packages/cli/src/__tests__/serve.test.ts` -- covers PRES-08
- [ ] `packages/cli/package.json` -- new package scaffolding
- [ ] `packages/cli/tsconfig.json` -- extends base config

## Sources

### Primary (HIGH confidence)
- [Slidev Importing Slides docs](https://sli.dev/features/importing-slides) -- `src:` frontmatter syntax, multi-file support, frontmatter merging behavior
- [Slidev Syntax Guide](https://sli.dev/guide/syntax) -- headmatter vs per-slide frontmatter, `---` separator format
- [Slidev CLI docs](https://sli.dev/builtin/cli) -- dev server flags, default port 3030, entry file parameter
- [Slidev Built-in Layouts](https://sli.dev/builtin/layouts) -- all 19 built-in layouts and their frontmatter props
- [@slidev/cli API docs (Tessl mirror)](https://tessl.io/registry/tessl/npm-slidev--cli/52.1.0/files/docs/index.md) -- `createServer`, `resolveOptions`, `build`, `exportSlides` function signatures
- [Commander.js GitHub](https://github.com/tj/commander.js) -- `.addCommand()` API, nested subcommands, TypeScript types
- [Commander.js jsDocs](https://www.jsdocs.io/package/commander) -- v14.0.3 current, `addCommand` signature, `CommandOptions` interface

### Secondary (MEDIUM confidence)
- [Slidev Multi-Entries Proposal #53](https://github.com/slidevjs/slidev/issues/53) -- shipped in v0.15.0, HMR works across referenced files
- [Max Schmitt: Nested Subcommands](https://maxschmitt.me/posts/nested-subcommands-commander-node-js) -- standalone executable pattern (not recommended for ESM/TS, but validates nested subcommand support)
- [Slidev frontmatter.ts source](https://github.com/slidevjs/slidev/blob/main/packages/types/src/frontmatter.ts) -- complete frontmatter property list

### Tertiary (LOW confidence)
- Slidev HMR behavior with `src:` imported files -- documented as working but not empirically verified by this research; must validate in Plan 02-01

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- Commander.js and Slidev are well-documented, widely used, version-verified
- Architecture: HIGH -- `src:` import pattern is Slidev's official multi-file approach; eliminates the HMR loop concern from STATE.md
- Pitfalls: HIGH -- identified from official docs and real codebase patterns
- Programmatic API: MEDIUM -- API signatures verified via Tessl mirror docs; exact behavior with PGLite-managed presentations not yet validated

**Research date:** 2026-03-14
**Valid until:** 2026-04-14 (Slidev and Commander.js are stable; 30-day validity)
