/**
 * Unit tests for MCP component tool handlers.
 *
 * Tests: list_components (all + filtered), search_components (match + no match),
 * get_component (found + not found).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTedifyMcpServer } from '../server.js';
import { setContext, resetContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter, seedComponents } from '@tedify/core';

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

let mcpServer: McpServer;
let testDb: TestDb;
let tempDir: string;

async function callTool(name: string, args: Record<string, unknown> = {}): Promise<any> {
  const tools = (mcpServer as any)._registeredTools as Record<string, any>;
  const tool = tools[name];
  if (!tool) throw new Error(`Tool "${name}" not registered`);
  const handler = typeof tool.handler === 'function' ? tool.handler : tool.handler.handler;
  return handler(args, {});
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-mcp-comp-test-'));
  testDb = await createTestDb();
  const storage = new LocalFSAdapter(path.join(tempDir, 'presentations'));
  setContext({ db: testDb.db, storage });
  const result = await createTedifyMcpServer();
  mcpServer = result.server;
});

afterEach(async () => {
  resetContext();
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('list_components tool', () => {
  it('returns empty array when no components', async () => {
    const result = await callTool('list_components');
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(0);
  });

  it('returns seeded components', async () => {
    await seedComponents(testDb.db);
    const result = await callTool('list_components');
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it('filters by category', async () => {
    await seedComponents(testDb.db);
    const result = await callTool('list_components', { category: 'backgrounds' });
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
    for (const comp of data) {
      expect(comp.category).toBe('backgrounds');
    }
  });
});

describe('search_components tool', () => {
  it('returns matching components', async () => {
    await seedComponents(testDb.db);
    const result = await callTool('search_components', { query: 'aurora' });
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it('returns empty array for no match', async () => {
    await seedComponents(testDb.db);
    const result = await callTool('search_components', { query: 'xyznonexistent' });
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(0);
  });
});

describe('get_component tool', () => {
  it('returns component by slug', async () => {
    const components = await seedComponents(testDb.db);
    const slug = components[0].slug;

    const result = await callTool('get_component', { slug });
    const data = JSON.parse(result.content[0].text);
    expect(data.slug).toBe(slug);
    expect(data.name).toBeDefined();
  });

  it('returns error for not-found slug', async () => {
    const result = await callTool('get_component', { slug: 'nonexistent-slug' });
    expect(result.isError).toBe(true);
    const data = JSON.parse(result.content[0].text);
    expect(data.error).toBeDefined();
  });
});
