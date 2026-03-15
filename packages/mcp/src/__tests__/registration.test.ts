/**
 * Verification of modular tool registration and tool count.
 *
 * Ensures createTedifyMcpServer registers exactly 16 tools
 * with the correct names, and that each registration function
 * can be called independently.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createTedifyMcpServer } from '../server.js';
import { setContext, resetContext } from '../lib/context.js';
import {
  registerPresentationTools,
  registerSlideTools,
  registerGenerationTools,
  registerTemplateTools,
  registerComponentTools,
  registerEmbedTools,
} from '../tools/index.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter, type Database, type StorageAdapter } from '@tedify/core';

let testDb: TestDb;
let tempDir: string;
let db: Database;
let storage: StorageAdapter;

const EXPECTED_TOOLS = [
  'create_presentation',
  'list_presentations',
  'get_presentation',
  'update_presentation',
  'delete_presentation',
  'create_slide',
  'update_slide',
  'delete_slide',
  'list_slides',
  'generate_manifest',
  'list_templates',
  'apply_template',
  'list_components',
  'search_components',
  'get_component',
  'create_embed_slide',
];

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-mcp-reg-test-'));
  testDb = await createTestDb();
  storage = new LocalFSAdapter(path.join(tempDir, 'presentations'));
  db = testDb.db;
  setContext({ db, storage });
});

afterEach(async () => {
  resetContext();
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

function getToolNames(server: McpServer): string[] {
  const tools = (server as any)._registeredTools as Record<string, any>;
  return Object.keys(tools);
}

describe('Tool registration', () => {
  it('createTedifyMcpServer registers exactly 16 tools', async () => {
    const { server } = await createTedifyMcpServer();
    const names = getToolNames(server);

    expect(names).toHaveLength(16);
  });

  it('tool names match expected set', async () => {
    const { server } = await createTedifyMcpServer();
    const names = getToolNames(server);

    expect(names.sort()).toEqual([...EXPECTED_TOOLS].sort());
  });

  it('registerPresentationTools can be called independently', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });
    registerPresentationTools(server, db, storage);

    const names = getToolNames(server);
    expect(names).toHaveLength(5);
    expect(names).toContain('create_presentation');
    expect(names).toContain('list_presentations');
    expect(names).toContain('get_presentation');
    expect(names).toContain('update_presentation');
    expect(names).toContain('delete_presentation');
  });

  it('registerSlideTools can be called independently', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });
    registerSlideTools(server, db, storage);

    const names = getToolNames(server);
    expect(names).toHaveLength(4);
    expect(names).toContain('create_slide');
    expect(names).toContain('update_slide');
    expect(names).toContain('delete_slide');
    expect(names).toContain('list_slides');
  });

  it('registerGenerationTools can be called independently', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });
    registerGenerationTools(server, db, storage);

    const names = getToolNames(server);
    expect(names).toHaveLength(1);
    expect(names).toContain('generate_manifest');
  });

  it('modular registration extends server without modifying existing files', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });

    // Register each group independently
    registerPresentationTools(server, db, storage);
    expect(getToolNames(server)).toHaveLength(5);

    registerSlideTools(server, db, storage);
    expect(getToolNames(server)).toHaveLength(9);

    registerGenerationTools(server, db, storage);
    expect(getToolNames(server)).toHaveLength(10);

    registerTemplateTools(server, db, storage);
    expect(getToolNames(server)).toHaveLength(12);

    registerComponentTools(server, db, storage);
    expect(getToolNames(server)).toHaveLength(15);

    registerEmbedTools(server, db, storage);
    expect(getToolNames(server)).toHaveLength(16);
  });

  it('registerTemplateTools can be called independently', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });
    registerTemplateTools(server, db, storage);

    const names = getToolNames(server);
    expect(names).toHaveLength(2);
    expect(names).toContain('list_templates');
    expect(names).toContain('apply_template');
  });

  it('registerComponentTools can be called independently', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });
    registerComponentTools(server, db, storage);

    const names = getToolNames(server);
    expect(names).toHaveLength(3);
    expect(names).toContain('list_components');
    expect(names).toContain('search_components');
    expect(names).toContain('get_component');
  });

  it('registerEmbedTools can be called independently', () => {
    const server = new McpServer({ name: 'test', version: '0.0.1' });
    registerEmbedTools(server, db, storage);

    const names = getToolNames(server);
    expect(names).toHaveLength(1);
    expect(names).toContain('create_embed_slide');
  });

  it('each registration function is a callable export from the tools barrel', async () => {
    const toolsModule = await import('../tools/index.js');

    expect(typeof toolsModule.registerPresentationTools).toBe('function');
    expect(typeof toolsModule.registerSlideTools).toBe('function');
    expect(typeof toolsModule.registerGenerationTools).toBe('function');
    expect(typeof toolsModule.registerTemplateTools).toBe('function');
    expect(typeof toolsModule.registerComponentTools).toBe('function');
    expect(typeof toolsModule.registerEmbedTools).toBe('function');
  });
});
