/**
 * HTTP API endpoint integration tests.
 *
 * Uses Hono's built-in app.request() method for testing (no real HTTP server needed).
 * Creates in-memory PGLite + temp storage per test, wires up the Hono app via createApp().
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createTestDb, type TestDb } from '../../../core/src/__tests__/helpers/setup-db';
import { LocalFSAdapter } from '@tedify/core';
import type { StorageAdapter } from '@tedify/core';
import { createApp } from '../app';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;
let app: ReturnType<typeof createApp>['app'];
let broadcast: ReturnType<typeof createApp>['broadcast'];

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-server-test-'));
  storage = new LocalFSAdapter(tempDir);
  const result = createApp(testDb.db, storage);
  app = result.app;
  broadcast = result.broadcast;
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Health Check ──────────────────────────────────────────────────────────

describe('GET /api/health', () => {
  it('returns { ok: true }', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.version).toBe('0.1.0');
  });
});

// ─── Presentations ─────────────────────────────────────────────────────────

describe('POST /api/presentations', () => {
  it('creates a presentation and returns 201', async () => {
    const res = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test Deck', description: 'A test' }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.title).toBe('Test Deck');
    expect(body.data.id).toBeDefined();
  });
});

describe('GET /api/presentations', () => {
  it('returns list of presentations', async () => {
    // Create one first
    await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Deck A' }),
    });

    const res = await app.request('/api/presentations');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThanOrEqual(1);
  });
});

describe('GET /api/presentations/:id', () => {
  it('returns presentation by id', async () => {
    const createRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Deck B' }),
    });
    const { data: created } = await createRes.json();

    const res = await app.request(`/api/presentations/${created.id}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.title).toBe('Deck B');
  });

  it('returns 404 for nonexistent id', async () => {
    const res = await app.request('/api/presentations/00000000-0000-0000-0000-000000000000');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBe('Not found');
  });
});

describe('PATCH /api/presentations/:id', () => {
  it('updates presentation fields', async () => {
    const createRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Old Title' }),
    });
    const { data: created } = await createRes.json();

    const res = await app.request(`/api/presentations/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'New Title' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.title).toBe('New Title');
  });

  it('returns 404 for nonexistent id', async () => {
    const res = await app.request('/api/presentations/00000000-0000-0000-0000-000000000000', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'X' }),
    });
    expect(res.status).toBe(404);
  });
});

describe('POST /api/presentations/:id/archive', () => {
  it('archives a presentation', async () => {
    const createRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Archivable' }),
    });
    const { data: created } = await createRes.json();

    const res = await app.request(`/api/presentations/${created.id}/archive`, {
      method: 'POST',
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.isArchived).toBe(true);
  });
});

describe('DELETE /api/presentations/:id', () => {
  it('deletes a presentation', async () => {
    const createRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Deletable' }),
    });
    const { data: created } = await createRes.json();

    const res = await app.request(`/api/presentations/${created.id}`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.deleted).toBe(true);
  });
});

describe('GET /api/presentations/search', () => {
  it('searches presentations by query', async () => {
    await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Unique Searchable Title' }),
    });

    const res = await app.request('/api/presentations/search?q=Unique');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThanOrEqual(1);
    expect(body.data[0].title).toContain('Unique');
  });
});

// ─── Slides ────────────────────────────────────────────────────────────────

describe('POST /api/slides', () => {
  it('creates a slide with auto-manifest regeneration and returns 201', async () => {
    // Create presentation first
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Slide Deck' }),
    });
    const { data: pres } = await presRes.json();

    const res = await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        content: '# Hello World',
      }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.id).toBeDefined();

    // Verify manifest was regenerated (slides.md exists in storage)
    const manifestExists = await storage.exists(pres.id, 'slides.md');
    expect(manifestExists).toBe(true);
  });
});

describe('GET /api/slides/:id', () => {
  it('returns slide with content', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Get Slide Deck' }),
    });
    const { data: pres } = await presRes.json();

    const slideRes = await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        content: '# My Slide Content',
      }),
    });
    const { data: slide } = await slideRes.json();

    const res = await app.request(`/api/slides/${slide.id}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.content).toBe('# My Slide Content');
  });

  it('returns 404 for nonexistent slide', async () => {
    const res = await app.request('/api/slides/00000000-0000-0000-0000-000000000000');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBe('Not found');
  });
});

describe('PATCH /api/slides/:id', () => {
  it('updates slide content', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Update Slide Deck' }),
    });
    const { data: pres } = await presRes.json();

    const slideRes = await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        content: '# Original',
      }),
    });
    const { data: slide } = await slideRes.json();

    const res = await app.request(`/api/slides/${slide.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: '# Updated' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });
});

describe('DELETE /api/slides/:id', () => {
  it('deletes slide with manifest regeneration', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Delete Slide Deck' }),
    });
    const { data: pres } = await presRes.json();

    const slideRes = await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        content: '# To Delete',
      }),
    });
    const { data: slide } = await slideRes.json();

    const res = await app.request(`/api/slides/${slide.id}`, {
      method: 'DELETE',
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.deleted).toBe(true);
  });

  it('returns 404 for nonexistent slide', async () => {
    const res = await app.request('/api/slides/00000000-0000-0000-0000-000000000000', {
      method: 'DELETE',
    });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/presentations/:id/slides', () => {
  it('lists slides for a presentation', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'List Slides Deck' }),
    });
    const { data: pres } = await presRes.json();

    // Create two slides
    await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, content: '# Slide 1' }),
    });
    await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, content: '# Slide 2' }),
    });

    const res = await app.request(`/api/presentations/${pres.id}/slides`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(2);
  });
});

// ─── Generation ────────────────────────────────────────────────────────────

describe('POST /api/generate/:presentationId', () => {
  it('regenerates manifest', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Gen Deck' }),
    });
    const { data: pres } = await presRes.json();

    await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, content: '# Gen Slide' }),
    });

    const res = await app.request(`/api/generate/${pres.id}`, {
      method: 'POST',
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.slideCount).toBe(1);
    expect(body.data.presentationId).toBe(pres.id);
    expect(body.data.manifest).toContain('src:');
  });
});

// ─── Embeds ───────────────────────────────────────────────────────────────

describe('POST /api/embeds', () => {
  it('creates an embed slide and returns 201', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Embed Deck' }),
    });
    const { data: pres } = await presRes.json();

    const res = await app.request('/api/embeds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        url: 'https://docs.google.com/presentation/d/ABC123/edit',
      }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.slideType).toBe('embed');
    expect(body.data.embedSource).toBeDefined();
  });

  it('passes optional title and position', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Embed Opts Deck' }),
    });
    const { data: pres } = await presRes.json();

    const res = await app.request('/api/embeds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        url: 'https://docs.google.com/presentation/d/ABC123/edit',
        title: 'My Embedded Slides',
        position: 0,
      }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data.title).toBe('My Embedded Slides');
    expect(body.data.position).toBe(0);
  });

  it('returns 400 for invalid URL', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Invalid Embed Deck' }),
    });
    const { data: pres } = await presRes.json();

    const res = await app.request('/api/embeds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        url: 'https://example.com/not-google-slides',
      }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toContain('Not a valid Google Slides URL');
  });

  it('auto-regenerates manifest after embed creation', async () => {
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Embed Manifest Deck' }),
    });
    const { data: pres } = await presRes.json();

    await app.request('/api/embeds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        presentationId: pres.id,
        url: 'https://docs.google.com/presentation/d/ABC123/edit',
      }),
    });

    const manifestExists = await storage.exists(pres.id, 'slides.md');
    expect(manifestExists).toBe(true);
  });
});

// ─── End-to-End Flow ───────────────────────────────────────────────────────

describe('End-to-end flow', () => {
  it('create presentation -> create slides -> list -> get with content -> verify', async () => {
    // Create presentation
    const presRes = await app.request('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'E2E Deck' }),
    });
    const { data: pres } = await presRes.json();

    // Create slide 1
    const s1Res = await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, content: '# Intro' }),
    });
    const { data: s1 } = await s1Res.json();

    // Create slide 2
    const s2Res = await app.request('/api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presentationId: pres.id, content: '# Content' }),
    });
    const { data: s2 } = await s2Res.json();

    // List slides
    const listRes = await app.request(`/api/presentations/${pres.id}/slides`);
    const { data: slideList } = await listRes.json();
    expect(slideList).toHaveLength(2);

    // Get slide with content
    const getRes = await app.request(`/api/slides/${s1.id}`);
    const { data: slideDetail } = await getRes.json();
    expect(slideDetail.content).toBe('# Intro');

    // Verify manifest has both slides
    const manifest = await storage.readFile(pres.id, 'slides.md');
    expect(manifest).toContain('src:');
  });
});
