/**
 * Unit tests for all MCP tool handlers.
 *
 * Tests each of the 10 MCP tools by creating a server with injected
 * test context and exercising tools via direct handler invocation.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTedifyMcpServer } from '../server.js';
import { setContext, resetContext } from '../lib/context.js';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db.js';
import { LocalFSAdapter } from '@tedify/core';

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

let mcpServer: McpServer;
let testDb: TestDb;
let tempDir: string;

/** Call a tool on the MCP server by name with given args. */
async function callTool(name: string, args: Record<string, unknown> = {}): Promise<any> {
  const tools = (mcpServer as any)._registeredTools as Record<string, any>;
  const tool = tools[name];
  if (!tool) throw new Error(`Tool "${name}" not registered`);

  // The handler is either a function or a task handler object.
  // For regular tools it's a function: (args, extra) => result
  const handler = typeof tool.handler === 'function' ? tool.handler : tool.handler.handler;
  return handler(args, {});
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-mcp-test-'));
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

describe('Presentation tools', () => {
  it('create_presentation returns content with presentation data', async () => {
    const result = await callTool('create_presentation', { title: 'Test Deck' });

    expect(result.content).toBeDefined();
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe('text');

    const data = JSON.parse(result.content[0].text);
    expect(data.id).toBeDefined();
    expect(data.title).toBe('Test Deck');
  });

  it('list_presentations returns content with array of presentations', async () => {
    await callTool('create_presentation', { title: 'A' });
    await callTool('create_presentation', { title: 'B' });

    const result = await callTool('list_presentations');
    const data = JSON.parse(result.content[0].text);

    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(2);
  });

  it('get_presentation returns presentation details', async () => {
    const created = await callTool('create_presentation', { title: 'Fetchable' });
    const id = JSON.parse(created.content[0].text).id;

    const result = await callTool('get_presentation', { id });
    const data = JSON.parse(result.content[0].text);

    expect(data.id).toBe(id);
    expect(data.title).toBe('Fetchable');
  });

  it('get_presentation returns error for not-found', async () => {
    const result = await callTool('get_presentation', { id: '00000000-0000-0000-0000-000000000000' });

    expect(result.isError).toBe(true);
    const data = JSON.parse(result.content[0].text);
    expect(data.error).toBeDefined();
  });

  it('update_presentation updates fields and returns updated data', async () => {
    const created = await callTool('create_presentation', { title: 'Original' });
    const id = JSON.parse(created.content[0].text).id;

    const result = await callTool('update_presentation', { id, title: 'Updated' });
    const data = JSON.parse(result.content[0].text);

    expect(data.title).toBe('Updated');
  });

  it('delete_presentation removes presentation and returns confirmation', async () => {
    const created = await callTool('create_presentation', { title: 'To Delete' });
    const id = JSON.parse(created.content[0].text).id;

    const result = await callTool('delete_presentation', { id });
    const data = JSON.parse(result.content[0].text);

    expect(data.deleted).toBe(true);

    // Verify it's gone
    const getResult = await callTool('get_presentation', { id });
    expect(getResult.isError).toBe(true);
  });
});

describe('Slide tools', () => {
  let presId: string;

  beforeEach(async () => {
    const created = await callTool('create_presentation', { title: 'Slide Test Deck' });
    presId = JSON.parse(created.content[0].text).id;
  });

  it('create_slide creates slide with content and returns slide data', async () => {
    const result = await callTool('create_slide', {
      presentationId: presId,
      content: '# Hello World',
    });
    const data = JSON.parse(result.content[0].text);

    expect(data.id).toBeDefined();
    expect(data.presentationId).toBe(presId);
  });

  it('update_slide updates slide content/metadata', async () => {
    const created = await callTool('create_slide', {
      presentationId: presId,
      content: '# Original',
    });
    const slideId = JSON.parse(created.content[0].text).id;

    const result = await callTool('update_slide', {
      id: slideId,
      content: '# Updated Content',
    });
    const data = JSON.parse(result.content[0].text);

    expect(data.id).toBe(slideId);
  });

  it('delete_slide removes slide and returns confirmation', async () => {
    const created = await callTool('create_slide', {
      presentationId: presId,
      content: '# To Remove',
    });
    const slideId = JSON.parse(created.content[0].text).id;

    const result = await callTool('delete_slide', { id: slideId });
    const data = JSON.parse(result.content[0].text);

    expect(data.deleted).toBe(true);
  });

  it('list_slides returns slides for a presentation', async () => {
    await callTool('create_slide', { presentationId: presId, content: '# One' });
    await callTool('create_slide', { presentationId: presId, content: '# Two' });

    const result = await callTool('list_slides', { presentationId: presId });
    const data = JSON.parse(result.content[0].text);

    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(2);
  });

  it('create_slide auto-regenerates manifest after creation', async () => {
    await callTool('create_slide', {
      presentationId: presId,
      content: '# Auto Manifest',
    });

    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');

    expect(manifest).toContain('src: ./slides/');
  });

  it('delete_slide auto-regenerates manifest after deletion', async () => {
    const s1 = await callTool('create_slide', { presentationId: presId, content: '# First' });
    const s2 = await callTool('create_slide', { presentationId: presId, content: '# Second' });

    const slideId1 = JSON.parse(s1.content[0].text).id;

    // Delete first slide
    await callTool('delete_slide', { id: slideId1 });

    // Manifest should still exist with remaining slide
    const manifestPath = path.join(tempDir, 'presentations', presId, 'slides.md');
    const manifest = await readFile(manifestPath, 'utf-8');

    expect(manifest).toContain('src: ./slides/');
    // Only one slide src entry should remain
    const srcMatches = manifest.match(/src: \.\/slides\//g);
    expect(srcMatches).toHaveLength(1);
  });
});

describe('Generation tools', () => {
  it('generate_manifest regenerates slides.md and returns result', async () => {
    const created = await callTool('create_presentation', { title: 'Gen Test' });
    const presId = JSON.parse(created.content[0].text).id;

    await callTool('create_slide', { presentationId: presId, content: '# Slide' });

    const result = await callTool('generate_manifest', { presentationId: presId });
    const data = JSON.parse(result.content[0].text);

    expect(data).toBeDefined();
  });
});

describe('MCP content format', () => {
  it('all tools return MCP-compliant { content: [{ type: "text", text: ... }] } format', async () => {
    const created = await callTool('create_presentation', { title: 'Format Test' });
    const presId = JSON.parse(created.content[0].text).id;

    const toolResults = [
      created,
      await callTool('list_presentations'),
      await callTool('get_presentation', { id: presId }),
      await callTool('update_presentation', { id: presId, title: 'Updated' }),
    ];

    for (const result of toolResults) {
      expect(result.content).toBeDefined();
      expect(Array.isArray(result.content)).toBe(true);
      expect(result.content.length).toBeGreaterThan(0);
      expect(result.content[0].type).toBe('text');
      expect(typeof result.content[0].text).toBe('string');
      // Should be valid JSON
      expect(() => JSON.parse(result.content[0].text)).not.toThrow();
    }
  });
});
