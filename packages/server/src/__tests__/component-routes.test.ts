/**
 * HTTP API tests for component routes.
 *
 * Tests: GET /api/components (list + category), GET /api/components/search?q=
 * (match + no match), GET /api/components/:slug (found + not found).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db';
import { LocalFSAdapter, seedComponents } from '@tedify/core';
import type { StorageAdapter } from '@tedify/core';
import { createApp } from '../app';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;
let app: ReturnType<typeof createApp>['app'];

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-server-comp-test-'));
  storage = new LocalFSAdapter(tempDir);
  const result = createApp(testDb.db, storage);
  app = result.app;
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('GET /api/components', () => {
  it('returns empty list when no components', async () => {
    const res = await app.request('/api/components');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(0);
  });

  it('returns seeded components', async () => {
    await seedComponents(testDb.db);
    const res = await app.request('/api/components');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('filters by category query param', async () => {
    await seedComponents(testDb.db);
    const res = await app.request('/api/components?category=backgrounds');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
    for (const comp of body.data) {
      expect(comp.category).toBe('backgrounds');
    }
  });
});

describe('GET /api/components/search', () => {
  it('returns matching components', async () => {
    await seedComponents(testDb.db);
    const res = await app.request('/api/components/search?q=aurora');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('returns empty array for no match', async () => {
    await seedComponents(testDb.db);
    const res = await app.request('/api/components/search?q=xyznonexistent');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(0);
  });
});

describe('GET /api/components/:slug', () => {
  it('returns component by slug', async () => {
    const components = await seedComponents(testDb.db);
    const slug = components[0].slug;
    const res = await app.request(`/api/components/${slug}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.slug).toBe(slug);
    expect(body.data.name).toBeDefined();
  });

  it('returns 404 for nonexistent slug', async () => {
    const res = await app.request('/api/components/nonexistent-slug');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBe('Not found');
  });
});
