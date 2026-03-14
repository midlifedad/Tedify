/**
 * Unit tests for MCP template tool handlers.
 *
 * Tests: list_templates (all + filtered), apply_template (success + error cases).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTedifyMcpServer } from '../server.js';
import { setContext, resetContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter, seedTemplates } from '@tedify/core';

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
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-mcp-tmpl-test-'));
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

describe('list_templates tool', () => {
  it('returns empty array when no templates', async () => {
    const result = await callTool('list_templates');
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(0);
  });

  it('returns seeded templates', async () => {
    await seedTemplates(testDb.db);
    const result = await callTool('list_templates');
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it('filters by category', async () => {
    await seedTemplates(testDb.db);
    const result = await callTool('list_templates', { category: 'intro' });
    const data = JSON.parse(result.content[0].text);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
    for (const tmpl of data) {
      expect(tmpl.category).toBe('intro');
    }
  });
});

describe('apply_template tool', () => {
  it('applies template to create slide and regenerates manifest', async () => {
    const templates = await seedTemplates(testDb.db);
    const tmpl = templates[0];

    // Create a presentation first
    const presResult = await callTool('create_presentation', { title: 'Template Test' });
    const presId = JSON.parse(presResult.content[0].text).id;

    // Parse required params
    const paramDefs = tmpl.parameters ? JSON.parse(tmpl.parameters) : [];
    const params: Record<string, string> = {};
    for (const p of paramDefs) {
      if (p.required) {
        params[p.name] = 'Test Value';
      }
    }

    const result = await callTool('apply_template', {
      templateId: tmpl.id,
      presentationId: presId,
      params,
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.id).toBeDefined();
    expect(data.presentationId).toBe(presId);

    // Verify manifest was regenerated
    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');
    expect(manifest).toContain('src: ./slides/');
  });

  it('returns error for nonexistent template', async () => {
    const presResult = await callTool('create_presentation', { title: 'Error Test' });
    const presId = JSON.parse(presResult.content[0].text).id;

    const result = await callTool('apply_template', {
      templateId: '00000000-0000-0000-0000-000000000000',
      presentationId: presId,
      params: {},
    });

    expect(result.isError).toBe(true);
    const data = JSON.parse(result.content[0].text);
    expect(data.error).toBeDefined();
  });
});
