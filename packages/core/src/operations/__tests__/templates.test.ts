/**
 * Tests for template CRUD and apply operations.
 *
 * Uses in-memory PGLite via createTestDb() and temp-dir LocalFSAdapter.
 * Tests cover createTemplate, listTemplates, getTemplate, applyTemplate
 * including <<param>> substitution, required param validation, and defaults.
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
import {
  createTemplate,
  listTemplates,
  getTemplate,
  applyTemplate,
} from '../templates';

let testDb: TestDb;
let storage: StorageAdapter;
let tempDir: string;
let presId: string;

beforeEach(async () => {
  testDb = await createTestDb();
  tempDir = await mkdtemp(path.join(tmpdir(), 'tedify-template-test-'));
  storage = new LocalFSAdapter(tempDir);

  // Create a presentation for applyTemplate tests
  const pres = await createPresentation(testDb.db, storage, { title: 'Template Test Deck' });
  presId = pres.id;
});

afterEach(async () => {
  await testDb.cleanup();
  await rm(tempDir, { recursive: true, force: true });
});

describe('createTemplate', () => {
  it('inserts a template and returns the row with auto-generated UUID', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Basic Slide',
      category: 'content',
      description: 'A basic content slide',
      layout: 'default',
      markdownTemplate: '# <<title>>\n\n<<body>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Slide title', required: true },
        { name: 'body', type: 'string', description: 'Slide body', required: false, defaultValue: 'Content here' },
      ],
    });

    expect(template).toBeDefined();
    expect(template.id).toBeDefined();
    expect(template.name).toBe('Basic Slide');
    expect(template.category).toBe('content');
    expect(template.description).toBe('A basic content slide');
    expect(template.layout).toBe('default');
    expect(template.markdownTemplate).toBe('# <<title>>\n\n<<body>>');
    // Parameters should be stored as JSON string
    expect(template.parameters).toBeDefined();
    const parsedParams = JSON.parse(template.parameters!);
    expect(parsedParams).toHaveLength(2);
    expect(parsedParams[0].name).toBe('title');
  });

  it('stores componentIds as JSON string', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Component Template',
      markdownTemplate: '# Hello',
      componentIds: ['comp-1', 'comp-2'],
    });

    expect(template.componentIds).toBeDefined();
    const parsedIds = JSON.parse(template.componentIds!);
    expect(parsedIds).toEqual(['comp-1', 'comp-2']);
  });
});

describe('listTemplates', () => {
  it('returns all templates ordered by name', async () => {
    await createTemplate(testDb.db, { name: 'Zebra', markdownTemplate: '# Z' });
    await createTemplate(testDb.db, { name: 'Alpha', markdownTemplate: '# A' });
    await createTemplate(testDb.db, { name: 'Middle', markdownTemplate: '# M' });

    const list = await listTemplates(testDb.db);

    expect(list).toHaveLength(3);
    expect(list[0].name).toBe('Alpha');
    expect(list[1].name).toBe('Middle');
    expect(list[2].name).toBe('Zebra');
  });

  it('filters by category when provided', async () => {
    await createTemplate(testDb.db, { name: 'Intro 1', category: 'intro', markdownTemplate: '# I1' });
    await createTemplate(testDb.db, { name: 'Content 1', category: 'content', markdownTemplate: '# C1' });
    await createTemplate(testDb.db, { name: 'Intro 2', category: 'intro', markdownTemplate: '# I2' });

    const introTemplates = await listTemplates(testDb.db, 'intro');

    expect(introTemplates).toHaveLength(2);
    expect(introTemplates.every((t) => t.category === 'intro')).toBe(true);
  });
});

describe('getTemplate', () => {
  it('returns a single template by UUID', async () => {
    const created = await createTemplate(testDb.db, {
      name: 'Get Test',
      markdownTemplate: '# <<title>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
      ],
    });

    const fetched = await getTemplate(testDb.db, created.id);

    expect(fetched).toBeDefined();
    expect(fetched!.id).toBe(created.id);
    expect(fetched!.name).toBe('Get Test');
  });

  it('returns null for nonexistent UUID', async () => {
    const result = await getTemplate(testDb.db, '00000000-0000-0000-0000-000000000000');
    expect(result).toBeNull();
  });
});

describe('applyTemplate', () => {
  it('resolves <<param>> tokens and creates a slide with rendered content', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Title Slide',
      layout: 'cover',
      markdownTemplate: '# <<title>>\n\n<<subtitle>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
        { name: 'subtitle', type: 'string', description: 'Subtitle', required: true },
      ],
    });

    const slide = await applyTemplate(testDb.db, storage, template.id, presId, {
      title: 'My Presentation',
      subtitle: 'A great talk',
    });

    expect(slide).toBeDefined();
    expect(slide.presentationId).toBe(presId);
    expect(slide.layout).toBe('cover');
    expect(slide.templateId).toBe(template.id);

    // Verify rendered content in storage
    const slideWithContent = await getSlide(testDb.db, storage, slide.id);
    expect(slideWithContent!.content).toBe('# My Presentation\n\nA great talk');
  });

  it('fills defaults for optional params not provided', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Default Test',
      markdownTemplate: '# <<title>>\n\n<<body>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
        { name: 'body', type: 'string', description: 'Body', required: false, defaultValue: 'Default body text' },
      ],
    });

    const slide = await applyTemplate(testDb.db, storage, template.id, presId, {
      title: 'Only Title',
    });

    const slideWithContent = await getSlide(testDb.db, storage, slide.id);
    expect(slideWithContent!.content).toBe('# Only Title\n\nDefault body text');
  });

  it('throws Error with missing param names when required params are missing', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Required Test',
      markdownTemplate: '# <<title>>\n\n<<author>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
        { name: 'author', type: 'string', description: 'Author', required: true },
      ],
    });

    await expect(
      applyTemplate(testDb.db, storage, template.id, presId, {})
    ).rejects.toThrow('title');

    await expect(
      applyTemplate(testDb.db, storage, template.id, presId, {})
    ).rejects.toThrow('author');
  });

  it('throws Error "Template not found" for nonexistent template', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    await expect(
      applyTemplate(testDb.db, storage, fakeId, presId, {})
    ).rejects.toThrow(`Template not found: ${fakeId}`);
  });

  it('keeps <<param>> tokens not in params dict as-is in output', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Partial Apply',
      markdownTemplate: '# <<title>>\n\n<<unknownParam>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
      ],
    });

    const slide = await applyTemplate(testDb.db, storage, template.id, presId, {
      title: 'Hello',
    });

    const slideWithContent = await getSlide(testDb.db, storage, slide.id);
    expect(slideWithContent!.content).toBe('# Hello\n\n<<unknownParam>>');
  });

  it('sets templateId on the created slide', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Link Test',
      markdownTemplate: '# <<title>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
      ],
    });

    const slide = await applyTemplate(testDb.db, storage, template.id, presId, {
      title: 'Linked',
    });

    expect(slide.templateId).toBe(template.id);
  });

  it('respects optional position and title in options', async () => {
    const template = await createTemplate(testDb.db, {
      name: 'Options Test',
      markdownTemplate: '# <<title>>',
      parameters: [
        { name: 'title', type: 'string', description: 'Title', required: true },
      ],
    });

    const slide = await applyTemplate(testDb.db, storage, template.id, presId, {
      title: 'With Options',
    }, { position: 5, title: 'Custom Title' });

    expect(slide.position).toBe(5);
    expect(slide.title).toBe('Custom Title');
  });
});
