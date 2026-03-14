/**
 * Tests for component CRUD, search, and dependency extraction operations.
 *
 * Uses in-memory PGLite via createTestDb().
 * Components don't use storage (no file system), so no LocalFSAdapter needed.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';

import {
  registerComponent,
  listComponents,
  searchComponents,
  getComponent,
  getComponentBySlug,
  getComponentDeps,
} from '../components';

import type { CreateComponentInput } from '../../types';

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.cleanup();
});

function makeComponent(overrides: Partial<CreateComponentInput> = {}): CreateComponentInput {
  return {
    name: 'Aurora Background',
    slug: 'aurora-background',
    category: 'backgrounds',
    vueComponent: '<AuroraBackground />',
    description: 'A shimmering aurora effect background',
    sourcePackage: 'inspira-ui',
    parameters: [
      { name: 'color', type: 'string', description: 'Primary color', required: false, defaultValue: '#7c3aed' },
    ],
    dependencies: ['motion-v'],
    exampleUsage: '---\nlayout: default\n---\n\n<AuroraBackground color="#7c3aed" />',
    ...overrides,
  };
}

describe('registerComponent', () => {
  it('inserts a component and returns the row with auto-generated UUID', async () => {
    const input = makeComponent();
    const result = await registerComponent(testDb.db, input);

    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('string');
    expect(result.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(result.name).toBe('Aurora Background');
    expect(result.slug).toBe('aurora-background');
    expect(result.category).toBe('backgrounds');
    expect(result.vueComponent).toBe('<AuroraBackground />');
    expect(result.description).toBe('A shimmering aurora effect background');
    expect(result.sourcePackage).toBe('inspira-ui');
    expect(result.exampleUsage).toBe('---\nlayout: default\n---\n\n<AuroraBackground color="#7c3aed" />');
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.isInstalled).toBe(false);
  });

  it('stores parameters as JSON string', async () => {
    const input = makeComponent();
    const result = await registerComponent(testDb.db, input);

    const parsed = JSON.parse(result.parameters!);
    expect(parsed).toEqual([
      { name: 'color', type: 'string', description: 'Primary color', required: false, defaultValue: '#7c3aed' },
    ]);
  });

  it('stores dependencies as JSON string', async () => {
    const input = makeComponent();
    const result = await registerComponent(testDb.db, input);

    const parsed = JSON.parse(result.dependencies!);
    expect(parsed).toEqual(['motion-v']);
  });

  it('throws on duplicate slug (unique constraint)', async () => {
    await registerComponent(testDb.db, makeComponent());

    await expect(
      registerComponent(testDb.db, makeComponent({ name: 'Another Aurora' }))
    ).rejects.toThrow();
  });
});

describe('listComponents', () => {
  it('returns all components ordered by name', async () => {
    await registerComponent(testDb.db, makeComponent({ name: 'Zebra', slug: 'zebra' }));
    await registerComponent(testDb.db, makeComponent({ name: 'Alpha', slug: 'alpha' }));
    await registerComponent(testDb.db, makeComponent({ name: 'Middle', slug: 'middle' }));

    const results = await listComponents(testDb.db);
    expect(results).toHaveLength(3);
    expect(results[0].name).toBe('Alpha');
    expect(results[1].name).toBe('Middle');
    expect(results[2].name).toBe('Zebra');
  });

  it('filters by category when provided', async () => {
    await registerComponent(testDb.db, makeComponent({ name: 'BG1', slug: 'bg1', category: 'backgrounds' }));
    await registerComponent(testDb.db, makeComponent({ name: 'BG2', slug: 'bg2', category: 'backgrounds' }));
    await registerComponent(testDb.db, makeComponent({ name: 'Text1', slug: 'text1', category: 'text-animations' }));

    const bgs = await listComponents(testDb.db, 'backgrounds');
    expect(bgs).toHaveLength(2);
    expect(bgs.every(c => c.category === 'backgrounds')).toBe(true);

    const texts = await listComponents(testDb.db, 'text-animations');
    expect(texts).toHaveLength(1);
    expect(texts[0].name).toBe('Text1');
  });

  it('returns empty array when no components exist', async () => {
    const results = await listComponents(testDb.db);
    expect(results).toEqual([]);
  });
});

describe('searchComponents', () => {
  it('finds components by name (case-insensitive)', async () => {
    await registerComponent(testDb.db, makeComponent({ name: 'Aurora Background', slug: 'aurora' }));
    await registerComponent(testDb.db, makeComponent({ name: 'Particle Effect', slug: 'particle', description: 'Floating particles' }));

    const results = await searchComponents(testDb.db, 'aurora');
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Aurora Background');
  });

  it('finds components by description (case-insensitive)', async () => {
    await registerComponent(testDb.db, makeComponent({
      name: 'Cool Effect',
      slug: 'cool',
      description: 'A shimmering aurora overlay',
    }));

    const results = await searchComponents(testDb.db, 'AURORA');
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Cool Effect');
  });

  it('returns results ordered by name', async () => {
    await registerComponent(testDb.db, makeComponent({ name: 'Zebra Glow', slug: 'zebra', description: 'glowing effect' }));
    await registerComponent(testDb.db, makeComponent({ name: 'Alpha Glow', slug: 'alpha', description: 'glowing effect' }));

    const results = await searchComponents(testDb.db, 'glow');
    expect(results).toHaveLength(2);
    expect(results[0].name).toBe('Alpha Glow');
    expect(results[1].name).toBe('Zebra Glow');
  });

  it('returns empty array when no matches', async () => {
    await registerComponent(testDb.db, makeComponent());
    const results = await searchComponents(testDb.db, 'nonexistent-xyz');
    expect(results).toEqual([]);
  });
});

describe('getComponent', () => {
  it('returns a component by UUID', async () => {
    const inserted = await registerComponent(testDb.db, makeComponent());
    const result = await getComponent(testDb.db, inserted.id);

    expect(result).toBeDefined();
    expect(result!.id).toBe(inserted.id);
    expect(result!.name).toBe('Aurora Background');
  });

  it('returns null for nonexistent UUID', async () => {
    const result = await getComponent(testDb.db, '00000000-0000-4000-a000-000000000000');
    expect(result).toBeNull();
  });
});

describe('getComponentBySlug', () => {
  it('returns a component by slug', async () => {
    await registerComponent(testDb.db, makeComponent({ slug: 'aurora-bg' }));
    const result = await getComponentBySlug(testDb.db, 'aurora-bg');

    expect(result).toBeDefined();
    expect(result!.slug).toBe('aurora-bg');
    expect(result!.name).toBe('Aurora Background');
  });

  it('returns null for nonexistent slug', async () => {
    const result = await getComponentBySlug(testDb.db, 'does-not-exist');
    expect(result).toBeNull();
  });
});

describe('getComponentDeps', () => {
  it('parses dependencies JSON string and returns string array', async () => {
    const inserted = await registerComponent(testDb.db, makeComponent({
      dependencies: ['motion-v', 'three', '@vueuse/core'],
    }));
    const deps = getComponentDeps(inserted);
    expect(deps).toEqual(['motion-v', 'three', '@vueuse/core']);
  });

  it('returns empty array when dependencies is null', async () => {
    const inserted = await registerComponent(testDb.db, makeComponent({
      dependencies: undefined,
    }));
    const deps = getComponentDeps(inserted);
    expect(deps).toEqual([]);
  });

  it('returns empty array when dependencies is empty JSON array', async () => {
    const inserted = await registerComponent(testDb.db, makeComponent({
      dependencies: [],
    }));
    const deps = getComponentDeps(inserted);
    expect(deps).toEqual([]);
  });
});
