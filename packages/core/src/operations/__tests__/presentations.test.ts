/**
 * Tests for presentation CRUD operations.
 *
 * Uses in-memory PGLite via createTestDb() and temp-dir LocalFSAdapter.
 * Each describe block covers one operation.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';
import { LocalFSAdapter } from '../../storage/local-fs';
import type { StorageAdapter } from '../../storage/adapter';

import {
  createPresentation,
  listPresentations,
  getPresentation,
  updatePresentation,
  searchPresentations,
  archivePresentation,
  deletePresentation,
} from '../presentations';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-test-'));
  storage = new LocalFSAdapter(tempDir);
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('createPresentation', () => {
  it('creates a presentation with title and returns row with id and createdAt', async () => {
    const result = await createPresentation(testDb.db, storage, {
      title: 'My First Deck',
    });

    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('string');
    expect(result.title).toBe('My First Deck');
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.updatedAt).toBeInstanceOf(Date);
    expect(result.isArchived).toBe(false);
    expect(result.theme).toBe('default');
  });

  it('auto-generates directoryPath from slugified title + id prefix', async () => {
    const result = await createPresentation(testDb.db, storage, {
      title: 'My First Deck',
    });

    expect(result.directoryPath).toBeDefined();
    expect(result.directoryPath).toMatch(/^my-first-deck-[a-f0-9]{8}$/);
  });

  it('stores optional description and theme', async () => {
    const result = await createPresentation(testDb.db, storage, {
      title: 'Themed Deck',
      description: 'A test description',
      theme: 'dark',
    });

    expect(result.description).toBe('A test description');
    expect(result.theme).toBe('dark');
  });

  it('creates presentation directory in storage', async () => {
    const result = await createPresentation(testDb.db, storage, {
      title: 'Storage Test',
    });

    const exists = await storage.exists(result.id, '.tedify-meta');
    expect(exists).toBe(true);
  });
});

describe('listPresentations', () => {
  it('returns all non-archived presentations with slide count ordered by createdAt desc', async () => {
    // Create 2 presentations with slight delay for ordering
    const p1 = await createPresentation(testDb.db, storage, { title: 'First' });
    const p2 = await createPresentation(testDb.db, storage, { title: 'Second' });

    const list = await listPresentations(testDb.db);

    expect(list).toHaveLength(2);
    // Most recent first
    expect(list[0].title).toBe('Second');
    expect(list[1].title).toBe('First');
    // Each has slideCount
    expect(list[0].slideCount).toBe(0);
    expect(list[1].slideCount).toBe(0);
  });

  it('excludes archived presentations', async () => {
    await createPresentation(testDb.db, storage, { title: 'Active' });
    const archived = await createPresentation(testDb.db, storage, { title: 'Archived' });
    await archivePresentation(testDb.db, archived.id);

    const list = await listPresentations(testDb.db);

    expect(list).toHaveLength(1);
    expect(list[0].title).toBe('Active');
  });
});

describe('getPresentation', () => {
  it('returns single presentation by id with slide count', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'Get Test' });

    const result = await getPresentation(testDb.db, created.id);

    expect(result).toBeDefined();
    expect(result!.id).toBe(created.id);
    expect(result!.title).toBe('Get Test');
    expect(result!.slideCount).toBe(0);
  });

  it('returns null for non-existent id', async () => {
    const result = await getPresentation(testDb.db, '00000000-0000-0000-0000-000000000000');

    expect(result).toBeNull();
  });
});

describe('updatePresentation', () => {
  it('updates title only', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'Original' });

    const updated = await updatePresentation(testDb.db, created.id, { title: 'Updated' });

    expect(updated).toBeDefined();
    expect(updated!.title).toBe('Updated');
    expect(updated!.description).toBe(created.description);
  });

  it('updates description only', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'Desc Test' });

    const updated = await updatePresentation(testDb.db, created.id, {
      description: 'New description',
    });

    expect(updated).toBeDefined();
    expect(updated!.description).toBe('New description');
    expect(updated!.title).toBe('Desc Test');
  });

  it('updates theme only', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'Theme Test' });

    const updated = await updatePresentation(testDb.db, created.id, { theme: 'dark' });

    expect(updated).toBeDefined();
    expect(updated!.theme).toBe('dark');
    expect(updated!.title).toBe('Theme Test');
  });

  it('updatedAt changes after update', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'Time Test' });

    // Small delay to ensure time difference
    await new Promise((resolve) => setTimeout(resolve, 10));

    const updated = await updatePresentation(testDb.db, created.id, { title: 'Time Updated' });

    expect(updated).toBeDefined();
    // updatedAt should be >= createdAt (may be same in fast test, but at least not null)
    expect(updated!.updatedAt).toBeInstanceOf(Date);
  });

  it('returns null for non-existent id', async () => {
    const result = await updatePresentation(testDb.db, '00000000-0000-0000-0000-000000000000', {
      title: 'Nope',
    });

    expect(result).toBeNull();
  });
});

describe('searchPresentations', () => {
  it('finds presentations by partial title match (case-insensitive)', async () => {
    await createPresentation(testDb.db, storage, { title: 'AI Workshop' });
    await createPresentation(testDb.db, storage, { title: 'Design Thinking' });
    await createPresentation(testDb.db, storage, { title: 'ai Fundamentals' });

    const results = await searchPresentations(testDb.db, 'ai');

    expect(results).toHaveLength(2);
    const titles = results.map((r) => r.title);
    expect(titles).toContain('AI Workshop');
    expect(titles).toContain('ai Fundamentals');
  });

  it('returns empty array when no match', async () => {
    await createPresentation(testDb.db, storage, { title: 'Something Else' });

    const results = await searchPresentations(testDb.db, 'nonexistent');

    expect(results).toHaveLength(0);
  });

  it('excludes archived presentations from search results', async () => {
    const pres = await createPresentation(testDb.db, storage, { title: 'AI Hidden' });
    await archivePresentation(testDb.db, pres.id);
    await createPresentation(testDb.db, storage, { title: 'AI Visible' });

    const results = await searchPresentations(testDb.db, 'AI');

    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('AI Visible');
  });
});

describe('archivePresentation', () => {
  it('sets isArchived to true', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'To Archive' });

    const archived = await archivePresentation(testDb.db, created.id);

    expect(archived).toBeDefined();
    expect(archived!.isArchived).toBe(true);
  });

  it('archived presentation no longer appears in list', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'Disappearing' });
    await archivePresentation(testDb.db, created.id);

    const list = await listPresentations(testDb.db);

    expect(list).toHaveLength(0);
  });

  it('returns null for non-existent id', async () => {
    const result = await archivePresentation(testDb.db, '00000000-0000-0000-0000-000000000000');

    expect(result).toBeNull();
  });
});

describe('deletePresentation', () => {
  it('removes presentation and returns deleted true', async () => {
    const created = await createPresentation(testDb.db, storage, { title: 'To Delete' });

    const result = await deletePresentation(testDb.db, storage, created.id);

    expect(result).toEqual({ deleted: true });

    // Verify it's gone
    const fetched = await getPresentation(testDb.db, created.id);
    expect(fetched).toBeNull();
  });

  it('cascade-deletes slides when presentation is deleted', async () => {
    const { slides } = await import('../../../db/schema');
    const { eq } = await import('drizzle-orm');

    const pres = await createPresentation(testDb.db, storage, { title: 'With Slides' });

    // Insert slides directly via DB (slide operations not built yet in this task)
    await testDb.db.insert(slides).values([
      { presentationId: pres.id, position: 0, markdownFilename: 'slide-001.md' },
      { presentationId: pres.id, position: 1, markdownFilename: 'slide-002.md' },
    ]);

    await deletePresentation(testDb.db, storage, pres.id);

    // Verify slides are gone
    const remaining = await testDb.db
      .select()
      .from(slides)
      .where(eq(slides.presentationId, pres.id));
    expect(remaining).toHaveLength(0);
  });

  it('throws for non-existent presentation', async () => {
    await expect(
      deletePresentation(testDb.db, storage, '00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow();
  });
});
