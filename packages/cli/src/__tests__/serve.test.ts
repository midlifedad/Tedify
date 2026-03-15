/**
 * Tests for `tedify serve <id>` command.
 *
 * Verifies:
 * - Serve command resolves presentation and generates manifest before starting server
 * - Serve command throws for non-existent presentation ID
 * - Default port is 3030
 * - --open flag is passed through to Slidev
 *
 * Mocks @slidev/cli (createServer, resolveOptions) since we cannot start a real
 * dev server in tests. Uses real PGLite + temp dir for presentation/manifest operations.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Command } from 'commander';

import { createServeCommand } from '../commands/serve.js';
import { createPresentationCommand } from '../commands/presentation.js';
import { createSlideCommand } from '../commands/slide.js';
import { resetContext, setContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter } from '@tedify/core';

// Mock @slidev/cli to prevent starting a real dev server
const mockListen = vi.fn().mockResolvedValue(undefined);
const mockClose = vi.fn().mockResolvedValue(undefined);
const mockServer = { listen: mockListen, close: mockClose };
const mockCreateServer = vi.fn().mockResolvedValue(mockServer);
const mockResolveOptions = vi.fn().mockResolvedValue({ entry: '/fake/slides.md', mode: 'dev' });

vi.mock('@slidev/cli', () => ({
  createServer: mockCreateServer,
  resolveOptions: mockResolveOptions,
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
  program.addCommand(createServeCommand());
  return program;
}

async function runJson(program: Command, args: string[]): Promise<{ ok: boolean; data?: any; error?: string }> {
  captured = [];
  await program.parseAsync(['node', 'tedify', '--json', ...args]);
  const output = captured.join('');
  return JSON.parse(output.trim());
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-serve-test-'));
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

  // Reset mocks between tests
  mockCreateServer.mockClear();
  mockResolveOptions.mockClear();
  mockListen.mockClear();
  mockClose.mockClear();
});

afterEach(async () => {
  stdoutSpy.mockRestore();
  consoleSpy.mockRestore();
  exitSpy.mockRestore();
  resetContext();
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('tedify serve', () => {
  it('resolves presentation and generates manifest before starting server', async () => {
    const program = buildProgram();

    // Create a presentation with a slide
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Serve Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide 1']);

    // Run serve command
    await program.parseAsync(['node', 'tedify', 'serve', presId]);

    // Verify manifest was generated (slides.md should exist)
    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');
    expect(manifest).toContain('theme:');
    expect(manifest).toContain('src: ./slides/');

    // Verify Slidev was called with correct entry
    expect(mockResolveOptions).toHaveBeenCalledOnce();
    const resolveCall = mockResolveOptions.mock.calls[0];
    expect(resolveCall[0].entry).toContain(path.join(presId, 'slides.md'));
    expect(resolveCall[1]).toBe('dev');

    // Verify server was created and started
    expect(mockCreateServer).toHaveBeenCalledOnce();
    expect(mockListen).toHaveBeenCalledOnce();
  });

  it('throws for non-existent presentation ID', async () => {
    const program = buildProgram();

    // Use a valid UUID format that doesn't exist in the DB
    // (PGLite rejects non-UUID strings for uuid columns with a query error)
    const fakeId = '00000000-0000-0000-0000-000000000000';
    await program.parseAsync(['node', 'tedify', '--json', 'serve', fakeId]);

    const output = captured.join('');
    const parsed = JSON.parse(output.trim());
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('Presentation not found');
    expect(parsed.error).toContain(fakeId);
  });

  it('uses default port 3030', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Port Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide']);

    await program.parseAsync(['node', 'tedify', 'serve', presId]);

    // Verify createServer was called with port 3030
    const createCall = mockCreateServer.mock.calls[0];
    expect(createCall[1].server.port).toBe(3030);
    expect(createCall[1].server.open).toBe(false);
  });

  it('passes --port and --open flags to Slidev', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Flags Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide']);

    await program.parseAsync(['node', 'tedify', 'serve', presId, '--port', '8080', '--open']);

    // Verify createServer was called with custom port and open flag
    const createCall = mockCreateServer.mock.calls[0];
    expect(createCall[1].server.port).toBe(8080);
    expect(createCall[1].server.open).toBe(true);
  });

  it('prints serving message with presentation title and slide count', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Message Test']);
    const presId = pres.data.id;
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# One']);
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Two']);

    await program.parseAsync(['node', 'tedify', 'serve', presId]);

    // Check console.log was called with serving message
    const logCalls = consoleSpy.mock.calls.map((call: any[]) => call[0]);
    expect(logCalls.some((msg: string) => msg.includes('Message Test'))).toBe(true);
    expect(logCalls.some((msg: string) => msg.includes('2 slides'))).toBe(true);
    expect(logCalls.some((msg: string) => msg.includes('http://localhost:3030'))).toBe(true);
    expect(logCalls.some((msg: string) => msg.includes('Ctrl+C'))).toBe(true);
  });

  it('commander help shows serve command with --port and --open options', () => {
    const program = buildProgram();
    const serveCmd = program.commands.find((c) => c.name() === 'serve');

    expect(serveCmd).toBeDefined();
    expect(serveCmd!.description()).toContain('Slidev dev server');

    const options = serveCmd!.options.map((o) => o.long);
    expect(options).toContain('--port');
    expect(options).toContain('--open');
  });
});
