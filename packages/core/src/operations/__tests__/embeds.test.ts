/**
 * Tests for Google Slides embed operations.
 *
 * Covers URL parsing (10+ formats), embed URL building,
 * and createEmbedSlide integration with PGLite + LocalFS storage.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';
import { LocalFSAdapter } from '../../storage/local-fs';
import type { StorageAdapter } from '../../storage/adapter';

import { createPresentation } from '../presentations';
import { getSlide } from '../slides';
import { parseGoogleSlidesUrl, buildEmbedUrl, createEmbedSlide } from '../embeds';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;
let presId: string;

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-embed-test-'));
  storage = new LocalFSAdapter(tempDir);

  // Create a presentation for embed slide tests
  const pres = await createPresentation(testDb.db, storage, { title: 'Embed Test Deck' });
  presId = pres.id;
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

// ─── parseGoogleSlidesUrl ─────────────────────────────────────────────────

describe('parseGoogleSlidesUrl', () => {
  it('extracts presentationId from /edit URL', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/edit');
    expect(result).toEqual({ presentationId: 'ABC123', isPublished: false });
  });

  it('extracts presentationId and slideId from /edit#slide=id.p', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/edit#slide=id.p');
    expect(result).toEqual({ presentationId: 'ABC123', slideId: 'p', isPublished: false });
  });

  it('extracts complex slideId from hash (ge63a4b4_1_0)', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/edit#slide=id.ge63a4b4_1_0');
    expect(result).toEqual({ presentationId: 'ABC123', slideId: 'ge63a4b4_1_0', isPublished: false });
  });

  it('extracts slideId from query param (?slide=id.p2) on /present URL', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/present?slide=id.p2');
    expect(result).toEqual({ presentationId: 'ABC123', slideId: 'p2', isPublished: false });
  });

  it('extracts presentationId from /preview URL', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/preview');
    expect(result).toEqual({ presentationId: 'ABC123', isPublished: false });
  });

  it('extracts published presentationId from /d/e/ URL', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/e/2PACX-1vABC123/pub');
    expect(result).toEqual({ presentationId: '2PACX-1vABC123', isPublished: true });
  });

  it('extracts slideId from published URL query param', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/e/2PACX-1vABC123/pub?slide=id.p');
    expect(result).toEqual({ presentationId: '2PACX-1vABC123', slideId: 'p', isPublished: true });
  });

  it('extracts presentationId from /embed URL', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/embed');
    expect(result).toEqual({ presentationId: 'ABC123', isPublished: false });
  });

  it('handles URL with trailing slash', () => {
    const result = parseGoogleSlidesUrl('https://docs.google.com/presentation/d/ABC123/edit/');
    expect(result).toEqual({ presentationId: 'ABC123', isPublished: false });
  });

  it('throws for non-Google-Slides URL', () => {
    expect(() => parseGoogleSlidesUrl('https://example.com/foo')).toThrow('Not a valid Google Slides URL');
  });

  it('throws for invalid URL string', () => {
    expect(() => parseGoogleSlidesUrl('invalid')).toThrow();
  });

  it('throws for Google Docs (not Slides) URL', () => {
    expect(() => parseGoogleSlidesUrl('https://docs.google.com/document/d/ABC123/edit')).toThrow('Not a valid Google Slides URL');
  });
});

// ─── buildEmbedUrl ────────────────────────────────────────────────────────

describe('buildEmbedUrl', () => {
  it('builds standard embed URL', () => {
    const url = buildEmbedUrl({ presentationId: 'ABC', isPublished: false });
    expect(url).toBe('https://docs.google.com/presentation/d/ABC/embed?start=false&loop=false');
  });

  it('builds embed URL with slideId', () => {
    const url = buildEmbedUrl({ presentationId: 'ABC', slideId: 'p', isPublished: false });
    expect(url).toBe('https://docs.google.com/presentation/d/ABC/embed?start=false&loop=false&slide=id.p');
  });

  it('builds published embed URL', () => {
    const url = buildEmbedUrl({ presentationId: '2PACX', isPublished: true });
    expect(url).toBe('https://docs.google.com/presentation/d/e/2PACX/embed?start=false&loop=false');
  });

  it('builds published embed URL with slideId', () => {
    const url = buildEmbedUrl({ presentationId: '2PACX', slideId: 'p2', isPublished: true });
    expect(url).toBe('https://docs.google.com/presentation/d/e/2PACX/embed?start=false&loop=false&slide=id.p2');
  });
});

// ─── createEmbedSlide ─────────────────────────────────────────────────────

describe('createEmbedSlide', () => {
  it('creates slide with slideType=embed and embedSource JSON', async () => {
    const slide = await createEmbedSlide(testDb.db, storage, {
      presentationId: presId,
      url: 'https://docs.google.com/presentation/d/ABC123/edit',
    });

    expect(slide).toBeDefined();
    expect(slide.id).toBeDefined();
    expect(slide.presentationId).toBe(presId);
    expect(slide.slideType).toBe('embed');
    expect(slide.layout).toBe('iframe');

    // Verify embedSource JSON
    expect(slide.embedSource).toBeDefined();
    const embedSource = JSON.parse(slide.embedSource!);
    expect(embedSource.provider).toBe('google-slides');
    expect(embedSource.presentationId).toBe('ABC123');
    expect(embedSource.isPublished).toBe(false);
    expect(embedSource.originalUrl).toBe('https://docs.google.com/presentation/d/ABC123/edit');
    expect(embedSource.embedUrl).toContain('/d/ABC123/embed');
  });

  it('writes correct Markdown with iframe layout and embed URL', async () => {
    const slide = await createEmbedSlide(testDb.db, storage, {
      presentationId: presId,
      url: 'https://docs.google.com/presentation/d/ABC123/edit',
    });

    // Read content from storage
    const slideWithContent = await getSlide(testDb.db, storage, slide.id);
    expect(slideWithContent).toBeDefined();
    expect(slideWithContent!.content).toContain('layout: iframe');
    expect(slideWithContent!.content).toContain('/d/ABC123/embed');
  });

  it('passes title and position through to created slide', async () => {
    const slide = await createEmbedSlide(testDb.db, storage, {
      presentationId: presId,
      url: 'https://docs.google.com/presentation/d/ABC123/edit',
      title: 'External Slide',
      position: 0,
    });

    expect(slide.title).toBe('External Slide');
    expect(slide.position).toBe(0);
  });

  it('handles published Google Slides URL', async () => {
    const slide = await createEmbedSlide(testDb.db, storage, {
      presentationId: presId,
      url: 'https://docs.google.com/presentation/d/e/2PACX-1vABC123/pub',
    });

    const embedSource = JSON.parse(slide.embedSource!);
    expect(embedSource.isPublished).toBe(true);
    expect(embedSource.presentationId).toBe('2PACX-1vABC123');
    expect(embedSource.embedUrl).toContain('/d/e/2PACX-1vABC123/embed');
  });

  it('preserves slideId in embedSource', async () => {
    const slide = await createEmbedSlide(testDb.db, storage, {
      presentationId: presId,
      url: 'https://docs.google.com/presentation/d/ABC123/edit#slide=id.p5',
    });

    const embedSource = JSON.parse(slide.embedSource!);
    expect(embedSource.slideId).toBe('p5');
    expect(embedSource.embedUrl).toContain('slide=id.p5');
  });
});
