/**
 * Tests for component and template seed data and seed functions.
 *
 * Validates the CURATED_COMPONENTS catalog (25 components, 6 categories)
 * and the idempotent seedComponents(db) function.
 * Validates BUILT_IN_TEMPLATES (12 templates, 3 categories)
 * and the idempotent seedTemplates(db) function.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { createTestDb, type TestDb } from '../../__tests__/helpers/setup-db';
import { CURATED_COMPONENTS, seedComponents } from '../components';
import { listComponents } from '../../operations/components';
import { BUILT_IN_TEMPLATES, seedTemplates } from '../templates';
import { listTemplates } from '../../operations/templates';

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

// ─── Template seed tests ──────────────────────────────────────────────────

describe('BUILT_IN_TEMPLATES', () => {
  it('contains exactly 12 templates', () => {
    expect(BUILT_IN_TEMPLATES).toHaveLength(12);
  });

  it('covers intro, content, and closing categories', () => {
    const categories = new Set(BUILT_IN_TEMPLATES.map((t) => t.category));
    expect(categories.has('intro')).toBe(true);
    expect(categories.has('content')).toBe(true);
    expect(categories.has('closing')).toBe(true);
  });

  it('has correct category distribution: intro(2), content(8+), closing(1+)', () => {
    const counts = BUILT_IN_TEMPLATES.reduce<Record<string, number>>((acc, t) => {
      const cat = t.category || 'uncategorized';
      acc[cat] = (acc[cat] || 0) + 1;
      return acc;
    }, {});

    expect(counts['intro']).toBe(2);
    expect(counts['content']).toBeGreaterThanOrEqual(8);
    expect(counts['closing']).toBeGreaterThanOrEqual(1);
  });

  it('every template has name, markdownTemplate, and valid parameter definitions', () => {
    for (const tmpl of BUILT_IN_TEMPLATES) {
      expect(tmpl.name, `template missing name`).toBeTruthy();
      expect(tmpl.markdownTemplate, `${tmpl.name} missing markdownTemplate`).toBeTruthy();
      if (tmpl.parameters) {
        for (const param of tmpl.parameters) {
          expect(param.name, `param in ${tmpl.name} missing name`).toBeTruthy();
          expect(['string', 'number', 'boolean']).toContain(param.type);
          expect(param.description, `param ${param.name} in ${tmpl.name} missing description`).toBeTruthy();
          expect(typeof param.required).toBe('boolean');
        }
      }
    }
  });

  it('every <<param>> token in markdownTemplate has a matching parameter entry', () => {
    for (const tmpl of BUILT_IN_TEMPLATES) {
      const tokens = [...tmpl.markdownTemplate.matchAll(/<<(\w+)>>/g)].map((m) => m[1]);
      const paramNames = new Set((tmpl.parameters || []).map((p) => p.name));

      for (const token of tokens) {
        expect(
          paramNames.has(token),
          `Template "${tmpl.name}" has token <<${token}>> but no matching parameter definition`
        ).toBe(true);
      }
    }
  });

  it('template layouts match Slidev built-in layouts', () => {
    const validLayouts = new Set([
      'cover', 'section', 'two-cols', 'two-cols-header',
      'image-left', 'image-right', 'quote', 'default', 'center',
    ]);

    for (const tmpl of BUILT_IN_TEMPLATES) {
      if (tmpl.layout) {
        expect(
          validLayouts.has(tmpl.layout),
          `Template "${tmpl.name}" has invalid layout: ${tmpl.layout}`
        ).toBe(true);
      }
    }
  });
});

describe('seedTemplates', () => {
  it('inserts 12 templates on first call', async () => {
    const inserted = await seedTemplates(testDb.db);
    expect(inserted).toHaveLength(12);

    const all = await listTemplates(testDb.db);
    expect(all).toHaveLength(12);
  });

  it('is idempotent: second call does not create duplicates', async () => {
    const first = await seedTemplates(testDb.db);
    expect(first).toHaveLength(12);

    const second = await seedTemplates(testDb.db);
    expect(second).toHaveLength(0);

    const all = await listTemplates(testDb.db);
    expect(all).toHaveLength(12);
  });
});
