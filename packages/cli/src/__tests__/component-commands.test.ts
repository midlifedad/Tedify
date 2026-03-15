/**
 * Integration tests for CLI component commands.
 *
 * Tests: component list, component search, component get, component register.
 * Uses real PGLite database (in-memory) and LocalFS storage in temp directories.
 * Injects the test context via setContext() to avoid drizzle-kit/api CJS issues.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Command } from 'commander';

import { createComponentCommand } from '../commands/component.js';
import { resetContext, setContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter, seedComponents } from '@tedify/core';

let captured: string[];
let stdoutSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let tempDir: string;
let testDb: TestDb;

function buildProgram(): Command {
  const program = new Command('tedify');
  program.option('--json', 'Output as structured JSON');
  program.exitOverride();
  program.addCommand(createComponentCommand());
  return program;
}

async function runJson(program: Command, args: string[]): Promise<{ ok: boolean; data?: any; error?: string }> {
  captured = [];
  await program.parseAsync(['node', 'tedify', '--json', ...args]);
  const output = captured.join('');
  return JSON.parse(output.trim());
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-cli-comp-test-'));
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

describe('Component list', () => {
  it('tedify component list --json returns empty array when no components', async () => {
    const program = buildProgram();
    const result = await runJson(program, ['component', 'list']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBe(0);
  });

  it('tedify component list --json returns seeded components', async () => {
    await seedComponents(testDb.db);
    const program = buildProgram();
    const result = await runJson(program, ['component', 'list']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBeGreaterThan(0);
  });

  it('tedify component list --category backgrounds --json filters by category', async () => {
    await seedComponents(testDb.db);
    const program = buildProgram();
    const result = await runJson(program, ['component', 'list', '--category', 'backgrounds']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBeGreaterThan(0);
    for (const comp of result.data) {
      expect(comp.category).toBe('backgrounds');
    }
  });
});

describe('Component search', () => {
  it('tedify component search <query> --json returns matching components', async () => {
    await seedComponents(testDb.db);
    const program = buildProgram();
    const result = await runJson(program, ['component', 'search', 'aurora']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBeGreaterThan(0);
  });

  it('tedify component search with no match --json returns empty array', async () => {
    await seedComponents(testDb.db);
    const program = buildProgram();
    const result = await runJson(program, ['component', 'search', 'xyznonexistent']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBe(0);
  });
});

describe('Component get', () => {
  it('tedify component get <slug> --json returns component details', async () => {
    await seedComponents(testDb.db);
    const program = buildProgram();

    // List first to get a slug
    const listResult = await runJson(program, ['component', 'list']);
    const slug = listResult.data[0].slug;

    const result = await runJson(program, ['component', 'get', slug]);

    expect(result.ok).toBe(true);
    expect(result.data.slug).toBe(slug);
    expect(result.data.name).toBeDefined();
  });
});

describe('Component register', () => {
  it('tedify component register --json registers a custom component', async () => {
    const program = buildProgram();

    const result = await runJson(program, [
      'component', 'register',
      '--name', 'Custom Widget',
      '--slug', 'custom-widget',
      '--category', 'layout',
      '--vue-component', '<CustomWidget />',
      '--description', 'A custom widget',
      '--example', '# Example\n\n<CustomWidget />',
    ]);

    expect(result.ok).toBe(true);
    expect(result.data.id).toBeDefined();
    expect(result.data.name).toBe('Custom Widget');
    expect(result.data.slug).toBe('custom-widget');
    expect(result.data.category).toBe('layout');
  });
});

describe('Noun-verb pattern', () => {
  it('component command has correct subcommands', () => {
    const program = buildProgram();
    const compCmd = program.commands.find((c) => c.name() === 'component')!;
    const verbs = compCmd.commands.map((c) => c.name());
    expect(verbs).toEqual(expect.arrayContaining(['list', 'search', 'get', 'register', 'install']));
  });
});
