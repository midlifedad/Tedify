/**
 * Tests for the manifest-based slides.md generation pipeline.
 *
 * Uses in-memory PGLite via createTestDb() and temp-dir LocalFSAdapter.
 * Tests cover: correct ordering, empty presentation, frontmatter isolation,
 * performance (<50ms for 50 slides), error handling, asset URL passthrough,
 * and manifest writing to storage.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';
import { LocalFSAdapter } from '../../storage/local-fs';
import type { StorageAdapter } from '../../storage/adapter';

import { createPresentation } from '../../operations/presentations';
import { createSlide, listSlides } from '../../operations/slides';

// Import from the module that doesn't exist yet (RED phase -- will fail)
import { generateManifest, type GenerateResult } from '../generate';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-gen-test-'));
  storage = new LocalFSAdapter(tempDir);
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('generateManifest', () => {
  it('produces headmatter + 3 src entries in DB position order', async () => {
    // Create a presentation with 3 slides
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Test Presentation',
      theme: 'seriph',
    });

    const s1 = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '# Slide One',
    });
    const s2 = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '# Slide Two',
    });
    const s3 = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '# Slide Three',
    });

    const result: GenerateResult = await generateManifest(testDb.db, storage, pres.id);

    // Check headmatter
    expect(result.manifest).toContain('theme: seriph');
    expect(result.manifest).toContain('title: "Test Presentation"');

    // Check src entries exist in correct order
    const srcEntries = result.manifest.match(/src: \.\/slides\/[^\n]+/g);
    expect(srcEntries).toHaveLength(3);
    expect(srcEntries![0]).toBe(`src: ./slides/${s1.markdownFilename}`);
    expect(srcEntries![1]).toBe(`src: ./slides/${s2.markdownFilename}`);
    expect(srcEntries![2]).toBe(`src: ./slides/${s3.markdownFilename}`);

    // Check result metadata
    expect(result.slideCount).toBe(3);
    expect(result.presentationId).toBe(pres.id);
  });

  it('produces headmatter only for presentation with no slides', async () => {
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Empty Deck',
      theme: 'default',
    });

    const result = await generateManifest(testDb.db, storage, pres.id);

    // Should have headmatter
    expect(result.manifest).toContain('theme: default');
    expect(result.manifest).toContain('title: "Empty Deck"');

    // Should have NO src entries
    expect(result.manifest).not.toContain('src:');
    expect(result.slideCount).toBe(0);
  });

  it('uses relative ./slides/{filename} format for src entries', async () => {
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Path Test',
    });

    const slide = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '# Content',
    });

    const result = await generateManifest(testDb.db, storage, pres.id);

    // Verify the exact path format
    expect(result.manifest).toContain(`src: ./slides/${slide.markdownFilename}`);

    // Should NOT use absolute paths
    expect(result.manifest).not.toMatch(/src: \/[^.]/);
  });

  it('does NOT include per-slide frontmatter in manifest entries', async () => {
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Frontmatter Test',
    });

    // Create a slide with frontmatter in its content
    await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '---\nlayout: cover\ntransition: fade\nclass: text-center\n---\n\n# Title Slide',
      layout: 'cover',
    });

    const result = await generateManifest(testDb.db, storage, pres.id);

    // Manifest should only have src: entries, no layout/transition/class
    // Split by slide separator to check individual entries
    const slideBlocks = result.manifest.split('---').filter((block) => block.includes('src:'));
    for (const block of slideBlocks) {
      // Each block should ONLY contain src: and whitespace
      const trimmed = block.trim();
      expect(trimmed).toMatch(/^src: \.\/slides\/[a-f0-9]+\.md$/);
    }
  });

  it('does not modify asset URLs in slide content files', async () => {
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Asset Test',
    });

    const assetContent = '# Hero\n\n![image](/@tedify-assets/hero.png)\n\nSee /@tedify-assets/logo.svg';
    const slide = await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: assetContent,
    });

    // Generate manifest
    await generateManifest(testDb.db, storage, pres.id);

    // Read the individual slide file - content should be unchanged
    const fileContent = await storage.readFile(pres.id, `slides/${slide.markdownFilename}`);
    expect(fileContent).toBe(assetContent);

    // Manifest just references the file via src, not touching asset URLs
    // (asset URLs live in slide files, not in the manifest)
  });

  it('completes in under 50ms for 50 slides', async () => {
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Performance Test',
    });

    // Create 50 slides
    for (let i = 0; i < 50; i++) {
      await createSlide(testDb.db, storage, {
        presentationId: pres.id,
        content: `# Slide ${i + 1}\n\nContent for slide ${i + 1}`,
      });
    }

    // Verify 50 slides exist
    const allSlides = await listSlides(testDb.db, pres.id);
    expect(allSlides).toHaveLength(50);

    // Time the generation
    const start = performance.now();
    const result = await generateManifest(testDb.db, storage, pres.id);
    const elapsed = performance.now() - start;

    expect(result.slideCount).toBe(50);
    expect(elapsed).toBeLessThan(50);
  });

  it('throws for non-existent presentation ID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';

    await expect(
      generateManifest(testDb.db, storage, fakeId)
    ).rejects.toThrow(/not found/i);
  });

  it('writes slides.md to storage at the correct path', async () => {
    const pres = await createPresentation(testDb.db, storage, {
      title: 'Write Test',
    });

    await createSlide(testDb.db, storage, {
      presentationId: pres.id,
      content: '# Hello',
    });

    const result = await generateManifest(testDb.db, storage, pres.id);

    // Verify the file was written to storage
    const fileExists = await storage.exists(pres.id, 'slides.md');
    expect(fileExists).toBe(true);

    // Verify the file content matches the returned manifest
    const fileContent = await storage.readFile(pres.id, 'slides.md');
    expect(fileContent).toBe(result.manifest);
  });
});
