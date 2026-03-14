/**
 * Tests for slide CRUD operations.
 *
 * Uses in-memory PGLite via createTestDb() and temp-dir LocalFSAdapter.
 * Each test creates a presentation first, then operates on slides within it.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';
import { LocalFSAdapter } from '../../storage/local-fs';
import type { StorageAdapter } from '../../storage/adapter';

import { createPresentation } from '../presentations';
import {
  createSlide,
  getSlide,
  updateSlide,
  deleteSlide,
  reorderSlides,
  duplicateSlide,
  listSlides,
} from '../slides';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;
let presId: string;

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-slide-test-'));
  storage = new LocalFSAdapter(tempDir);

  // Create a presentation for all slide tests
  const pres = await createPresentation(testDb.db, storage, { title: 'Slide Test Deck' });
  presId = pres.id;
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('createSlide', () => {
  it('creates slide with Markdown content and writes .md file via StorageAdapter', async () => {
    const slide = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: '# Hello World',
    });

    expect(slide).toBeDefined();
    expect(slide.id).toBeDefined();
    expect(slide.presentationId).toBe(presId);
    expect(slide.position).toBe(0);
    expect(slide.markdownFilename).toBeDefined();
    expect(slide.markdownFilename).toMatch(/\.md$/);

    // Verify file was written
    const content = await storage.readFile(presId, `slides/${slide.markdownFilename}`);
    expect(content).toBe('# Hello World');
  });

  it('auto-assigns position (append to end)', async () => {
    const s1 = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'Slide 1',
    });
    const s2 = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'Slide 2',
    });
    const s3 = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'Slide 3',
    });

    expect(s1.position).toBe(0);
    expect(s2.position).toBe(1);
    expect(s3.position).toBe(2);
  });

  it('explicit position inserts at that position', async () => {
    await createSlide(testDb.db, storage, { presentationId: presId, content: 'First' });
    await createSlide(testDb.db, storage, { presentationId: presId, content: 'Second' });

    const inserted = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'Inserted at 1',
      position: 1,
    });

    expect(inserted.position).toBe(1);

    // Check all positions are correct
    const all = await listSlides(testDb.db, presId);
    expect(all).toHaveLength(3);
    expect(all[0].position).toBe(0);
    expect(all[1].position).toBe(1);
    expect(all[2].position).toBe(2);
  });

  it('stores optional title and layout', async () => {
    const slide = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: '# Titled',
      title: 'My Title',
      layout: 'two-column',
    });

    expect(slide.title).toBe('My Title');
    expect(slide.layout).toBe('two-column');
  });
});

describe('getSlide', () => {
  it('returns slide metadata + Markdown content from storage', async () => {
    const created = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: '## Content Here',
    });

    const result = await getSlide(testDb.db, storage, created.id);

    expect(result).toBeDefined();
    expect(result!.id).toBe(created.id);
    expect(result!.content).toBe('## Content Here');
    expect(result!.presentationId).toBe(presId);
  });

  it('returns null for non-existent slide', async () => {
    const result = await getSlide(testDb.db, storage, '00000000-0000-0000-0000-000000000000');
    expect(result).toBeNull();
  });
});

describe('updateSlide', () => {
  it('updates Markdown content in storage', async () => {
    const created = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'Original content',
    });

    const updated = await updateSlide(testDb.db, storage, created.id, {
      content: 'Updated content',
    });

    expect(updated).toBeDefined();

    // Verify storage was updated
    const content = await storage.readFile(presId, `slides/${created.markdownFilename}`);
    expect(content).toBe('Updated content');
  });

  it('updates title and layout in DB', async () => {
    const created = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'Some content',
    });

    const updated = await updateSlide(testDb.db, storage, created.id, {
      title: 'New Title',
      layout: 'center',
    });

    expect(updated).toBeDefined();
    expect(updated!.title).toBe('New Title');
    expect(updated!.layout).toBe('center');
  });

  it('returns null for non-existent slide', async () => {
    const result = await updateSlide(testDb.db, storage, '00000000-0000-0000-0000-000000000000', {
      content: 'Nothing',
    });
    expect(result).toBeNull();
  });
});

describe('deleteSlide', () => {
  it('removes slide record and .md file', async () => {
    const slide = await createSlide(testDb.db, storage, {
      presentationId: presId,
      content: 'To delete',
    });

    const result = await deleteSlide(testDb.db, storage, slide.id);

    expect(result).toEqual({ deleted: true });

    // Verify slide is gone from DB
    const fetched = await getSlide(testDb.db, storage, slide.id);
    expect(fetched).toBeNull();

    // Verify file is gone from storage
    const exists = await storage.exists(presId, `slides/${slide.markdownFilename}`);
    expect(exists).toBe(false);
  });

  it('repositions remaining slides (no gaps)', async () => {
    const s0 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'Slide 0' });
    const s1 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'Slide 1' });
    const s2 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'Slide 2' });

    // Delete middle slide
    await deleteSlide(testDb.db, storage, s1.id);

    const remaining = await listSlides(testDb.db, presId);
    expect(remaining).toHaveLength(2);
    expect(remaining[0].id).toBe(s0.id);
    expect(remaining[0].position).toBe(0);
    expect(remaining[1].id).toBe(s2.id);
    expect(remaining[1].position).toBe(1);
  });

  it('returns null for non-existent slide', async () => {
    const result = await deleteSlide(testDb.db, storage, '00000000-0000-0000-0000-000000000000');
    expect(result).toBeNull();
  });
});

describe('reorderSlides', () => {
  it('accepts ordered array of slide IDs and updates positions', async () => {
    const s0 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'A' });
    const s1 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'B' });
    const s2 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'C' });

    // Reverse the order: C, B, A
    await reorderSlides(testDb.db, presId, [s2.id, s1.id, s0.id]);

    const reordered = await listSlides(testDb.db, presId);
    expect(reordered[0].id).toBe(s2.id);
    expect(reordered[0].position).toBe(0);
    expect(reordered[1].id).toBe(s1.id);
    expect(reordered[1].position).toBe(1);
    expect(reordered[2].id).toBe(s0.id);
    expect(reordered[2].position).toBe(2);
  });

  it('throws for invalid slide IDs', async () => {
    await createSlide(testDb.db, storage, { presentationId: presId, content: 'A' });

    await expect(
      reorderSlides(testDb.db, presId, ['00000000-0000-0000-0000-000000000000'])
    ).rejects.toThrow();
  });
});

describe('duplicateSlide', () => {
  it('creates new slide with same content at position after original', async () => {
    const s0 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'Original' });
    const s1 = await createSlide(testDb.db, storage, { presentationId: presId, content: 'After' });

    const dup = await duplicateSlide(testDb.db, storage, s0.id);

    expect(dup).toBeDefined();
    expect(dup.position).toBe(1);

    // Verify content was copied
    const dupContent = await getSlide(testDb.db, storage, dup.id);
    expect(dupContent!.content).toBe('Original');

    // Verify subsequent slides shifted
    const all = await listSlides(testDb.db, presId);
    expect(all).toHaveLength(3);
    expect(all[0].id).toBe(s0.id);
    expect(all[0].position).toBe(0);
    expect(all[1].id).toBe(dup.id);
    expect(all[1].position).toBe(1);
    expect(all[2].id).toBe(s1.id);
    expect(all[2].position).toBe(2);
  });
});

describe('listSlides', () => {
  it('returns all slides for a presentation ordered by position', async () => {
    await createSlide(testDb.db, storage, { presentationId: presId, content: 'First' });
    await createSlide(testDb.db, storage, { presentationId: presId, content: 'Second' });
    await createSlide(testDb.db, storage, { presentationId: presId, content: 'Third' });

    const list = await listSlides(testDb.db, presId);

    expect(list).toHaveLength(3);
    expect(list[0].position).toBe(0);
    expect(list[1].position).toBe(1);
    expect(list[2].position).toBe(2);
  });

  it('returns empty array for presentation with no slides', async () => {
    const list = await listSlides(testDb.db, presId);
    expect(list).toHaveLength(0);
  });
});
