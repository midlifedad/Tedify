/**
 * Integration tests for CLI commands.
 *
 * Tests the full command flow: parse args -> execute core operation -> format output.
 * Uses real PGLite database (in-memory) and LocalFS storage in temp directories.
 * Injects the test context via setContext() to avoid drizzle-kit/api CJS issues in Vite.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Command } from 'commander';

import { createPresentationCommand } from '../commands/presentation.js';
import { createSlideCommand } from '../commands/slide.js';
import { createEmbedCommand } from '../commands/embed.js';
import { resetContext, setContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter } from '@tedify/core';

/** Captured stdout output */
let captured: string[];
let stdoutSpy: ReturnType<typeof vi.spyOn>;
let exitSpy: ReturnType<typeof vi.spyOn>;
let tempDir: string;
let testDb: TestDb;

/**
 * Build a fresh program with --json, presentation, and slide commands.
 * Uses exitOverride to prevent process.exit during tests.
 */
function buildProgram(): Command {
  const program = new Command('tedify');
  program.option('--json', 'Output as structured JSON');
  program.exitOverride();
  program.addCommand(createPresentationCommand());
  program.addCommand(createSlideCommand());
  program.addCommand(createEmbedCommand());
  return program;
}

/**
 * Run a CLI command and return the parsed JSON envelope.
 * Args should be the user-facing args (e.g., ['presentation', 'create', '--title', 'Test'])
 */
async function runJson(program: Command, args: string[]): Promise<{ ok: boolean; data?: any; error?: string }> {
  captured = [];
  await program.parseAsync(['node', 'tedify', '--json', ...args]);
  const output = captured.join('');
  return JSON.parse(output.trim());
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-cli-test-'));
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

describe('Presentation commands', () => {
  it('tedify presentation create --title "Test" --json produces { ok: true, data: { id, title } }', async () => {
    const program = buildProgram();
    const result = await runJson(program, ['presentation', 'create', '--title', 'Test Deck']);

    expect(result.ok).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.data.id).toBeDefined();
    expect(result.data.title).toBe('Test Deck');
  });

  it('tedify presentation list --json returns { ok: true, data: [...] }', async () => {
    const program = buildProgram();

    // Create a presentation first
    await runJson(program, ['presentation', 'create', '--title', 'First']);
    await runJson(program, ['presentation', 'create', '--title', 'Second']);

    const result = await runJson(program, ['presentation', 'list']);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBe(2);
  });

  it('tedify presentation get <id> --json returns the presentation', async () => {
    const program = buildProgram();
    const createResult = await runJson(program, ['presentation', 'create', '--title', 'Fetchable']);
    const id = createResult.data.id;

    const result = await runJson(program, ['presentation', 'get', id]);

    expect(result.ok).toBe(true);
    expect(result.data.id).toBe(id);
    expect(result.data.title).toBe('Fetchable');
  });
});

describe('Slide commands', () => {
  it('tedify slide create --presentation <id> --content "# Hello" --json creates slide', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Slide Test']);
    const presId = pres.data.id;

    const result = await runJson(program, [
      'slide', 'create',
      '--presentation', presId,
      '--content', '# Hello World',
    ]);

    expect(result.ok).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.data.id).toBeDefined();
    expect(result.data.presentationId).toBe(presId);
  });

  it('tedify slide list --presentation <id> --json returns slides array', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'List Test']);
    const presId = pres.data.id;

    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# One']);
    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Two']);

    const result = await runJson(program, ['slide', 'list', '--presentation', presId]);

    expect(result.ok).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data.length).toBe(2);
  });

  it('after slide create, slides.md manifest exists in storage', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Manifest Test']);
    const presId = pres.data.id;

    await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Slide 1']);

    // The manifest should be at <tempDir>/presentations/<presId>/slides.md
    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');

    expect(manifest).toContain('theme:');
    expect(manifest).toContain('src: ./slides/');
  });

  it('slide update does NOT regenerate manifest (content-only edit)', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Update Test']);
    const presId = pres.data.id;

    const slide = await runJson(program, ['slide', 'create', '--presentation', presId, '--content', '# Original']);
    const slideId = slide.data.id;

    // Read manifest after create
    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifestBefore = await readFile(manifestPath, 'utf-8');

    // Update content (should NOT change manifest)
    await runJson(program, ['slide', 'update', slideId, '--content', '# Updated Content']);

    const manifestAfter = await readFile(manifestPath, 'utf-8');
    expect(manifestAfter).toBe(manifestBefore);
  });
});

describe('Embed commands', () => {
  it('tedify embed create --presentation <id> --url <url> --json creates embed slide', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Embed Test']);
    const presId = pres.data.id;

    const result = await runJson(program, [
      'embed', 'create',
      '--presentation', presId,
      '--url', 'https://docs.google.com/presentation/d/ABC123/edit',
    ]);

    expect(result.ok).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.data.id).toBeDefined();
    expect(result.data.presentationId).toBe(presId);
    expect(result.data.slideType).toBe('embed');
    expect(result.data.embedSource).toBeDefined();
  });

  it('tedify embed create with --title and --position passes optional params', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Embed Opts']);
    const presId = pres.data.id;

    const result = await runJson(program, [
      'embed', 'create',
      '--presentation', presId,
      '--url', 'https://docs.google.com/presentation/d/ABC123/edit',
      '--title', 'My Embed',
      '--position', '0',
    ]);

    expect(result.ok).toBe(true);
    expect(result.data.title).toBe('My Embed');
    expect(result.data.position).toBe(0);
  });

  it('tedify embed create with invalid URL produces error (not stack trace)', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Error Test']);
    const presId = pres.data.id;

    const result = await runJson(program, [
      'embed', 'create',
      '--presentation', presId,
      '--url', 'https://example.com/not-google-slides',
    ]);

    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();
    expect(result.error).toContain('Not a valid Google Slides URL');
  });

  it('after embed create, slides.md manifest is regenerated', async () => {
    const program = buildProgram();
    const pres = await runJson(program, ['presentation', 'create', '--title', 'Manifest Embed Test']);
    const presId = pres.data.id;

    await runJson(program, [
      'embed', 'create',
      '--presentation', presId,
      '--url', 'https://docs.google.com/presentation/d/ABC123/edit',
    ]);

    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');
    expect(manifest).toContain('src: ./slides/');
  });
});

describe('Noun-verb pattern', () => {
  it('commands follow tedify <noun> <verb> structure', () => {
    const program = buildProgram();
    const commands = program.commands.map((c) => c.name());

    // Top-level commands are nouns
    expect(commands).toContain('presentation');
    expect(commands).toContain('slide');
    expect(commands).toContain('embed');

    // Each noun has verb subcommands
    const presCmd = program.commands.find((c) => c.name() === 'presentation')!;
    const presVerbs = presCmd.commands.map((c) => c.name());
    expect(presVerbs).toEqual(expect.arrayContaining(['create', 'list', 'get', 'update', 'search', 'archive', 'delete']));

    const slideCmd = program.commands.find((c) => c.name() === 'slide')!;
    const slideVerbs = slideCmd.commands.map((c) => c.name());
    expect(slideVerbs).toEqual(expect.arrayContaining(['create', 'get', 'update', 'delete', 'reorder', 'duplicate', 'list']));

    const embedCmd = program.commands.find((c) => c.name() === 'embed')!;
    const embedVerbs = embedCmd.commands.map((c) => c.name());
    expect(embedVerbs).toEqual(expect.arrayContaining(['create']));
  });
});
