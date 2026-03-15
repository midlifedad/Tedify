/**
 * Integration test: Full lifecycle with real PGLite + real LocalFS.
 *
 * Proves DB and storage work together end-to-end:
 * create presentation -> add 3 slides -> reorder -> duplicate -> delete -> verify final state.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTestDb, type TestDb } from './helpers/setup-db';
import { LocalFSAdapter } from '../storage/local-fs';
import type { StorageAdapter } from '../storage/adapter';

import { createPresentation, getPresentation, deletePresentation } from '../operations/presentations';
import {
  createSlide,
  getSlide,
  listSlides,
  reorderSlides,
  duplicateSlide,
  deleteSlide,
} from '../operations/slides';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-integration-'));
  storage = new LocalFSAdapter(tempDir);
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('Full lifecycle integration', () => {
  it('create presentation -> add 3 slides -> reorder -> duplicate -> delete -> verify', async () => {
    // 1. Create presentation
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Integration Test Deck',
      description: 'Testing full lifecycle',
    });
    expect(pres.id).toBeDefined();
    expect(pres.title).toBe('Integration Test Deck');

    // Verify presentation directory exists
    const metaExists = await storage.exists(pres.id, '.tedify-meta');
    expect(metaExists).toBe(true);

    // 2. Add 3 slides with content
    const s1 = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '# Slide One\n\nIntroduction',
    });
    const s2 = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '## Slide Two\n\nMiddle content',
    });
    const s3 = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '### Slide Three\n\nConclusion',
    });

    // Verify files exist in storage
    expect(await storage.exists(pres.id, `slides/${s1.markdownFilename}`)).toBe(true);
    expect(await storage.exists(pres.id, `slides/${s2.markdownFilename}`)).toBe(true);
    expect(await storage.exists(pres.id, `slides/${s3.markdownFilename}`)).toBe(true);

    // Verify positions
    let allSlides = await listSlides(testDb.db, pres.id);
    expect(allSlides).toHaveLength(3);
    expect(allSlides[0].position).toBe(0);
    expect(allSlides[1].position).toBe(1);
    expect(allSlides[2].position).toBe(2);

    // 3. Reorder: reverse to [s3, s2, s1]
    await reorderSlides(testDb.db, pres.id, [s3.id, s2.id, s1.id]);

    allSlides = await listSlides(testDb.db, pres.id);
    expect(allSlides[0].id).toBe(s3.id);
    expect(allSlides[1].id).toBe(s2.id);
    expect(allSlides[2].id).toBe(s1.id);

    // 4. Duplicate slide 2 (now at position 1)
    const dup = await duplicateSlide(testDb.db, storage, s2.id);
    expect(dup).toBeDefined();

    allSlides = await listSlides(testDb.db, pres.id);
    expect(allSlides).toHaveLength(4);

    // Verify the duplicate has the same content as s2
    const dupContent = await getSlide(testDb.db, storage, dup.id);
    expect(dupContent!.content).toBe('## Slide Two\n\nMiddle content');

    // Verify duplicate file exists
    expect(await storage.exists(pres.id, `slides/${dup.markdownFilename}`)).toBe(true);

    // 5. Delete first slide (s3)
    await deleteSlide(testDb.db, storage, s3.id);

    allSlides = await listSlides(testDb.db, pres.id);
    expect(allSlides).toHaveLength(3);

    // Verify no position gaps
    expect(allSlides[0].position).toBe(0);
    expect(allSlides[1].position).toBe(1);
    expect(allSlides[2].position).toBe(2);

    // Verify s3's file is cleaned up
    expect(await storage.exists(pres.id, `slides/${s3.markdownFilename}`)).toBe(false);

    // 6. Verify presentation slide count
    const presWithCount = await getPresentation(testDb.db, pres.id);
    expect(presWithCount!.slideCount).toBe(3);

    // 7. Verify all remaining slide content is readable
    for (const slide of allSlides) {
      const full = await getSlide(testDb.db, storage, slide.id);
      expect(full).toBeDefined();
      expect(full!.content).toBeDefined();
      expect(full!.content.length).toBeGreaterThan(0);
    }
  });
});
