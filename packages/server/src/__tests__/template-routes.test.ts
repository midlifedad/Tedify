/**
 * HTTP API tests for template routes.
 *
 * Tests: GET /api/templates (list + category), GET /api/templates/:id (found + not found),
 * POST /api/templates/:id/apply (success + error).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db';
import { LocalFSAdapter, seedTemplates } from '@tedify/core';
import type { StorageAdapter } from '@tedify/core';
import { createApp } from '../app';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;
let app: ReturnType<typeof createApp>['app'];

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-server-tmpl-test-'));
  storage = new LocalFSAdapter(tempDir);
  const result = createApp(testDb.db, storage);
  app = result.app;
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('GET /api/templates', () => {
  it('returns empty list when no templates', async () => {
    const res = await app.request('/api/templates');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(0);
  });

  it('returns seeded templates', async () => {
    await seedTemplates(testDb.db);
    const res = await app.request('/api/templates');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('filters by category query param', async () => {
    await seedTemplates(testDb.db);
    const res = await app.request('/api/templates?category=intro');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
    for (const tmpl of body.data) {
      expect(tmpl.category).toBe('intro');
    }
  });
});

describe('GET /api/templates/:id', () => {
  it('returns template by ID', async () => {
    const templates = await seedTemplates(testDb.db);
    const tmpl = templates[0];
    const res = await app.request(`/api/templates/${tmpl.id}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.id).toBe(tmpl.id);
    expect(body.data.name).toBe(tmpl.name);
  });

  it('returns 404 for nonexistent id', async () => {
    const res = await app.request('/api/templates/00000000-0000-0000-0000-000000000000');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.ok).toBe(false);
  });
});

describe('POST /api/templates/:id/apply', () => {
  it('applies template, creates slide, and returns result', async () => {
    const templates = await seedTemplates(testDb.db);
    const tmpl = templates[0];

    // Create a presentation first
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Template Apply Test' }),
    });
    const { data: pres } = await presRes.json();

    // Parse required params
    const paramDefs = tmpl.parameters ? JSON.parse(tmpl.parameters) : [];
    const params: Record<string, string> = {};
    for (const p of paramDefs) {
      if (p.required) params[p.name] = 'Test Value';
    }

    const res = await app.request(`/api/templates/${tmpl.id}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, params }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.id).toBeDefined();
    expect(body.data.presentationId).toBe(pres.id);
  });

  it('returns 500 for nonexistent template', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Error Test' }),
    });
    const { data: pres } = await presRes.json();

    const res = await app.request('/api/templates/00000000-0000-0000-0000-000000000000/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, params: {} }),
    });
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBeDefined();
  });
});
