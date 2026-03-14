/**
 * Tests for component seed data and seedComponents function.
 *
 * Validates the CURATED_COMPONENTS catalog (25 components, 6 categories)
 * and the idempotent seedComponents(db) function.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';
import { CURATED_COMPONENTS, seedComponents } from '../components';
import { listComponents } from '../../operations/components';

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb();
});

afterEach(async () => {
  await testDb.cleanup();
});

describe('CURATED_COMPONENTS', () => {
  it('contains exactly 25 components', () => {
    expect(CURATED_COMPONENTS).toHaveLength(25);
  });

  it('has correct category distribution', () => {
    const counts = CURATED_COMPONENTS.reduce<Record<string, number>>((acc, c) => {
      acc[c.category] = (acc[c.category] || 0) + 1;
      return acc;
    }, {});

    expect(counts['backgrounds']).toBe(5);
    expect(counts['text-animations']).toBe(5);
    expect(counts['3d']).toBe(3);
    expect(counts['data-viz']).toBe(5);
    expect(counts['interactive']).toBe(4);
    expect(counts['layout']).toBe(3);
  });

  it('has all unique slugs', () => {
    const slugs = CURATED_COMPONENTS.map(c => c.slug);
    const uniqueSlugs = new Set(slugs);
    expect(uniqueSlugs.size).toBe(slugs.length);
  });

  it('all slugs match kebab-case pattern', () => {
    const kebabCase = /^[a-z0-9]+(-[a-z0-9]+)*$/;
    for (const comp of CURATED_COMPONENTS) {
      expect(comp.slug, `slug "${comp.slug}" should be kebab-case`).toMatch(kebabCase);
    }
  });

  it('every component has name, slug, category, vueComponent, description, and exampleUsage', () => {
    for (const comp of CURATED_COMPONENTS) {
      expect(comp.name, `component missing name`).toBeTruthy();
      expect(comp.slug, `component missing slug`).toBeTruthy();
      expect(comp.category, `component missing category`).toBeTruthy();
      expect(comp.vueComponent, `component missing vueComponent`).toBeTruthy();
      expect(comp.description, `${comp.slug} missing description`).toBeTruthy();
      expect(comp.exampleUsage, `${comp.slug} missing exampleUsage`).toBeTruthy();
    }
  });

  it('components requiring motion-v list it as a dependency', () => {
    const motionComponents = ['text-reveal', 'blur-reveal-text', 'number-ticker', 'stat-counter'];
    for (const slug of motionComponents) {
      const comp = CURATED_COMPONENTS.find(c => c.slug === slug);
      expect(comp, `${slug} should exist`).toBeDefined();
      expect(comp!.dependencies, `${slug} should have dependencies`).toBeDefined();
      expect(comp!.dependencies, `${slug} should include motion-v`).toContain('motion-v');
    }
  });

  it('globe-3d lists three and @vueuse/core as dependencies', () => {
    const globe = CURATED_COMPONENTS.find(c => c.slug === 'globe-3d');
    expect(globe).toBeDefined();
    expect(globe!.dependencies).toContain('three');
    expect(globe!.dependencies).toContain('@vueuse/core');
  });

  it('chart components list chart.js and vue-chartjs as dependencies', () => {
    const chartSlugs = ['bar-chart', 'line-chart', 'pie-chart'];
    for (const slug of chartSlugs) {
      const comp = CURATED_COMPONENTS.find(c => c.slug === slug);
      expect(comp, `${slug} should exist`).toBeDefined();
      expect(comp!.dependencies, `${slug} should have dependencies`).toBeDefined();
      expect(comp!.dependencies, `${slug} should include chart.js`).toContain('chart.js');
      expect(comp!.dependencies, `${slug} should include vue-chartjs`).toContain('vue-chartjs');
    }
  });

  it('qr-code lists qrcode as dependency', () => {
    const qr = CURATED_COMPONENTS.find(c => c.slug === 'qr-code');
    expect(qr).toBeDefined();
    expect(qr!.dependencies).toContain('qrcode');
  });

  it('CSS-only components have empty or undefined dependencies', () => {
    const cssSlugs = [
      'aurora-background', 'particle-background', 'gradient-mesh', 'flickering-grid', 'starfield',
      'typewriter-effect', 'colorful-text',
      'card-3d-effect', 'carousel-3d',
      'progress-ring',
      'click-counter', 'poll-vote', 'tabs-panel',
      'browser-frame', 'phone-frame', 'bento-grid',
    ];
    for (const slug of cssSlugs) {
      const comp = CURATED_COMPONENTS.find(c => c.slug === slug);
      expect(comp, `${slug} should exist`).toBeDefined();
      const deps = comp!.dependencies;
      expect(
        deps === undefined || (Array.isArray(deps) && deps.length === 0),
        `${slug} should have no dependencies, got: ${JSON.stringify(deps)}`
      ).toBe(true);
    }
  });
});

describe('seedComponents', () => {
  it('inserts 25 components on first call', async () => {
    const inserted = await seedComponents(testDb.db);
    expect(inserted).toHaveLength(25);

    const all = await listComponents(testDb.db);
    expect(all).toHaveLength(25);
  });

  it('is idempotent: second call does not create duplicates', async () => {
    const first = await seedComponents(testDb.db);
    expect(first).toHaveLength(25);

    const second = await seedComponents(testDb.db);
    expect(second).toHaveLength(0);

    const all = await listComponents(testDb.db);
    expect(all).toHaveLength(25);
  });
});
