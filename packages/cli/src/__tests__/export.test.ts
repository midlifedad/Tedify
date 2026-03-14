/**
 * Tests for `tedify export <id>` command.
 *
 * Verifies:
 * - Export command resolves presentation, generates manifest, then calls slidev export
 * - --output flag passes through to slidev export CLI
 * - --with-clicks flag adds --with-clicks to slidev export
 * - --dark flag adds --dark to slidev export
 * - Invalid presentation ID returns error message
 * - --json flag returns structured JSON with output path
 *
 * Mocks child_process.execFile since we cannot run the real slidev export
 * (requires Playwright + browser). Uses real PGLite + temp dir for
 * presentation/manifest operations.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Command } from 'commander';

import { createExportCommand } from '../commands/export.js';
import { createPresentationCommand } from '../commands/presentation.js';
import { createSlideCommand } from '../commands/slide.js';
import { resetContext, setContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter } from '@tedify/core';

// Use vi.hoisted() so mockExecFile is available when vi.mock factory runs (hoisted to top)
const { mockExecFile } = vi.hoisted(() => {
  const mockExecFile = vi.fn((_cmd: string, _args: string[], _opts: any, cb: Function) => {
    cb(null, 'Export complete', '');
  });
  return { mockExecFile };
});

vi.mock('node:child_process', () => ({
  execFile: mockExecFile,
}));

let captured: string[];
let stdoutSpy: ReturnType<typeof vi.spyOn>;
let consoleSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let tempDir: string;
let testDb: TestDb;

function buildProgram(): Command {
  const program = new Command('tedify');
  program.option('--json', 'Output as structured JSON');
  program.exitOverride();
  program.addCommand(createPresentationCommand());
  program.addCommand(createSlideCommand());
  program.addCommand(createExportCommand());
  return program;
}

async function runJson(program: Command, args: string[]): Promise<{ ok: boolean; data?: any; error?: string }> {
  captured = [];
  await program.parseAsync(['node', 'tedify', '--json', ...args]);
  const output = captured.join('');
  return JSON.parse(output.trim());
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-export-test-'));
  testDb = await createTestDb();
  const storage = new LocalFSAdapter(path.join(tempDir, 'presentations'));
  setContext({ db: testDb.db, storage });
  captured = [];
  stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: any) => {
    captured.push(typeof chunk === 'string' ? chunk : chunk.toString());
    return true;
  });
  consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

  mockExecFile.mockClear();
});

afterEach(async () => {
  stdoutSpy.mockRestore();
  consoleSpy.mockRestore();
  exitSpy.mockRestore();
  resetContext();
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('tedify export', () => {
  it('generates manifest then executes slidev export with correct arguments', async () => {
    const program = buildProgram();

    // Create a presentation with a slide
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Export Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide 1']);

    // Run export command
    await program.parseAsync(['node', 'tedify', 'export', presId]);

    // Verify slidev export was called
    expect(mockExecFile).toHaveBeenCalledOnce();
    const [cmd, args] = mockExecFile.mock.calls[0];
    expect(cmd).toBe('npx');
    expect(args[0]).toBe('slidev');
    expect(args[1]).toBe('export');
    // Entry path should point to slides.md
    expect(args[2]).toContain(path.join(presId, 'slides.md'));
    // Default output should include title
    expect(args).toContain('--output');
  });

  it('--output flag passes through to slidev export command', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Output Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide']);

    await program.parseAsync(['node', 'tedify', 'export', presId, '--output', 'custom.pdf']);

    expect(mockExecFile).toHaveBeenCalledOnce();
    const args = mockExecFile.mock.calls[0][1] as string[];
    const outputIdx = args.indexOf('--output');
    expect(outputIdx).toBeGreaterThan(-1);
    expect(args[outputIdx + 1]).toBe('custom.pdf');
  });

  it('--with-clicks flag adds --with-clicks to slidev export', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Clicks Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide']);

    await program.parseAsync(['node', 'tedify', 'export', presId, '--with-clicks']);

    expect(mockExecFile).toHaveBeenCalledOnce();
    const args = mockExecFile.mock.calls[0][1] as string[];
    expect(args).toContain('--with-clicks');
  });

  it('--dark flag adds --dark to slidev export', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Dark Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide']);

    await program.parseAsync(['node', 'tedify', 'export', presId, '--dark']);

    expect(mockExecFile).toHaveBeenCalledOnce();
    const args = mockExecFile.mock.calls[0][1] as string[];
    expect(args).toContain('--dark');
  });

  it('nonexistent ID prints error', async () => {
    const program = buildProgram();

    // Use a valid UUID format that doesn't exist in the DB
    const fakeId = '00000000-0000-0000-0000-000000000000';
    await program.parseAsync(['node', 'tedify', '--json', 'export', fakeId]);

    const output = captured.join('');
    const parsed = JSON.parse(output.trim());
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('Presentation not found');
    expect(parsed.error).toContain(fakeId);
  });

  it('--json flag returns structured JSON with output path', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'JSON Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide']);

    const result = await runJson(program, ['export', presId]);

    expect(result.ok).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.data.output).toBeDefined();
    expect(result.data.output).toContain('.pdf');
  });

  it('commander help shows export command with --output, --with-clicks, and --dark options', () => {
    const program = buildProgram();
    const exportCmd = program.commands.find((c) => c.name() === 'export');

    expect(exportCmd).toBeDefined();
    expect(exportCmd!.description()).toContain('PDF');

    const options = exportCmd!.options.map((o) => o.long);
    expect(options).toContain('--output');
    expect(options).toContain('--with-clicks');
    expect(options).toContain('--dark');
  });
});
