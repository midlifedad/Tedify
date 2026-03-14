import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { eq } from 'drizzle-orm';

describe('Database Schema', () => {
  let db: any;
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    const { createTestDb } = await import('../../__tests__/helpers/setup-db');
    const result = await createTestDb();
    db = result.db;
    cleanup = result.cleanup;
  });

  afterEach(async () => {
    await cleanup();
  });

  it('createTestDb succeeds and returns a db instance', () => {
    expect(db).toBeDefined();
    expect(db.insert).toBeTypeOf('function');
    expect(db.select).toBeTypeOf('function');
  });

  it('inserts and selects a presentation', async () => {
    const { presentations } = await import('../schema');

    const [row] = await db.insert(presentations).values({
      title: 'Test Presentation',
      directoryPath: '/test/path',
    }).returning();

    expect(row.id).toBeDefined();
    expect(row.title).toBe('Test Presentation');
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.updatedAt).toBeInstanceOf(Date);
    expect(row.isArchived).toBe(false);
    expect(row.theme).toBe('default');
  });

  it('creates all 5 tables via schema push', async () => {
    // Verify all tables exist by inserting into each
    const { presentations, slides, templates, components, assets } = await import('../schema');

    // presentations
    const [pres] = await db.insert(presentations).values({
      title: 'P1',
      directoryPath: '/p1',
    }).returning();
    expect(pres.id).toBeDefined();

    // slides
    const [slide] = await db.insert(slides).values({
      presentationId: pres.id,
      position: 0,
      markdownFilename: '001.md',
    }).returning();
    expect(slide.id).toBeDefined();

    // templates
    const [tmpl] = await db.insert(templates).values({
      name: 'Basic',
      markdownTemplate: '# {{title}}',
    }).returning();
    expect(tmpl.id).toBeDefined();

    // components
    const [comp] = await db.insert(components).values({
      name: 'Aurora',
      slug: 'aurora-bg',
      category: 'backgrounds',
      vueComponent: '<AuroraBg />',
    }).returning();
    expect(comp.id).toBeDefined();

    // assets
    const [asset] = await db.insert(assets).values({
      presentationId: pres.id,
      filename: 'hero.png',
    }).returning();
    expect(asset.id).toBeDefined();
  });

  it('cascade deletes slides when presentation is deleted', async () => {
    const { presentations, slides } = await import('../schema');

    // Create a presentation with 2 slides
    const [pres] = await db.insert(presentations).values({
      title: 'To Delete',
      directoryPath: '/del',
    }).returning();

    await db.insert(slides).values([
      { presentationId: pres.id, position: 0, markdownFilename: '001.md' },
      { presentationId: pres.id, position: 1, markdownFilename: '002.md' },
    ]);

    // Verify slides exist
    const slidesBefore = await db.select().from(slides).where(eq(slides.presentationId, pres.id));
    expect(slidesBefore).toHaveLength(2);

    // Delete presentation
    await db.delete(presentations).where(eq(presentations.id, pres.id));

    // Verify slides are cascade deleted
    const slidesAfter = await db.select().from(slides).where(eq(slides.presentationId, pres.id));
    expect(slidesAfter).toHaveLength(0);
  });

  it('cascade deletes assets when presentation is deleted', async () => {
    const { presentations, assets } = await import('../schema');

    const [pres] = await db.insert(presentations).values({
      title: 'Asset Test',
      directoryPath: '/asset-test',
    }).returning();

    await db.insert(assets).values({
      presentationId: pres.id,
      filename: 'image.png',
    });

    // Delete presentation
    await db.delete(presentations).where(eq(presentations.id, pres.id));

    // Verify assets are cascade deleted
    const assetsAfter = await db.select().from(assets).where(eq(assets.presentationId, pres.id));
    expect(assetsAfter).toHaveLength(0);
  });
});
