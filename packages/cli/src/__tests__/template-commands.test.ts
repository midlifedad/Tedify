/**
 * Integration tests for CLI template commands.
 *
 * Tests: template list, template get, template apply, template create.
 * Uses real PGLite database (in-memory) and LocalFS storage in temp directories.
 * Injects the test context via setContext() to avoid drizzle-kit/api CJS issues.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Command } from 'commander';

import { createTemplateCommand } from '../commands/template.js';
import { createPresentationCommand } from '../commands/presentation.js';
import { resetContext, setContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter, seedTemplates } from '@tedify/core';

let captured: string[];
let stdoutSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let tempDir: string;
let testDb: TestDb;

function buildProgram(): Command {
  const program = new Command('tedify');
  program.option('--json', 'Output as structured JSON');
  program.exitOverride();
  program.addCommand(createTemplateCommand());
  program.addCommand(createPresentationCommand());
  return program;
}

async function runJson(program: Command, args: string[]): Promise<{ ok: boolean; data?: any; error?: string }> {
  captured = [];
  await program.parseAsync(['node', 'tedify', '--json', ...args]);
  const output = captured.join('');
  return JSON.parse(output.trim());
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-cli-tmpl-test-'));
  testDb = await createTestDb();
  const storage = new LocalFSAdapter(path.join(tempDir, 'presentations'));
  setContext({ db: testDb.db, storage });
  captured = [];
  stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: any) => {
    captured.push(typeof chunk === 'string' ? chunk : chunk.toString());
    return true;
  });
  exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
});

afterEach(async () => {
  stdoutSpy.mockRestore();
  exitSpy.mockRestore();
  resetContext();
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('Template list', () => {
  it('tedify template list --json returns empty array when no templates', async () => {
    const program = buildProgram();
    const result = await runJson(program, ['template', 'list']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBe(0);
  });

  it('tedify template list --json returns seeded templates', async () => {
    await seedTemplates(testDb.db);
    const program = buildProgram();
    const result = await runJson(program, ['template', 'list']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBeGreaterThan(0);
  });

  it('tedify template list --category intro --json filters by category', async () => {
    await seedTemplates(testDb.db);
    const program = buildProgram();
    const result = await runJson(program, ['template', 'list', '--category', 'intro']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBeGreaterThan(0);
    for (const tmpl of result.data) {
      expect(tmpl.category).toBe('intro');
    }
  });
});

describe('Template get', () => {
  it('tedify template get <id> --json returns template details', async () => {
    const templates = await seedTemplates(testDb.db);
    const template = templates[0];
    const program = buildProgram();

    const result = await runJson(program, ['template', 'get', template.id]);

    expect(result.ok).toBe(true);
    expect(result.data.id).toBe(template.id);
    expect(result.data.name).toBe(template.name);
  });
});

describe('Template apply', () => {
  it('tedify template apply creates slide from template and regenerates manifest', async () => {
    const templates = await seedTemplates(testDb.db);
    const program = buildProgram();

    // Create a presentation first
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Template Apply Test']);
    const presId = pres.data.id;

    // Find a template - pick one with required params
    const tmpl = templates.find(t => t.parameters) ?? templates[0];

    // Parse params to know what to pass
    const paramDefs = tmpl.parameters ? JSON.parse(tmpl.parameters) : [];
    const paramArgs: string[] = [];
    for (const p of paramDefs) {
      if (p.required) {
        paramArgs.push('--param', `${p.name}=Test Value`);
      }
    }

    const result = await runJson(program, [
      'template', 'apply',
      '--template-id', tmpl.id,
      '--presentation-id', presId,
      ...paramArgs,
    ]);

    expect(result.ok).toBe(true);
    expect(result.data.id).toBeDefined();
    expect(result.data.presentationId).toBe(presId);

    // Verify manifest was regenerated
    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');
    expect(manifest).toContain('src: ./slides/');
  });
});

describe('Template create', () => {
  it('tedify template create --json creates a custom template', async () => {
    const program = buildProgram();

    const result = await runJson(program, [
      'template', 'create',
      '--name', 'Custom Template',
      '--markdown', '# <<title>>\n\n<<body>>',
      '--param', 'title:string:Title text:true',
      '--param', 'body:string:Body text:false',
    ]);

    expect(result.ok).toBe(true);
    expect(result.data.id).toBeDefined();
    expect(result.data.name).toBe('Custom Template');
    expect(result.data.markdownTemplate).toContain('<<title>>');
  });
});
