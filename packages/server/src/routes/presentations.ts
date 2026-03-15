/**
 * Presentation REST API routes.
 *
 * 7 presentation endpoints + listSlides + reorderSlides = 9 routes total:
 *   POST   /               - createPresentation
 *   GET    /               - listPresentations
 *   GET    /search         - searchPresentations (MUST be before /:id)
 *   GET    /:id            - getPresentation
 *   PATCH  /:id            - updatePresentation
 *   POST   /:id/archive    - archivePresentation
 *   DELETE /:id            - deletePresentation
 *   GET    /:id/slides     - listSlides
 *   PUT    /:id/slides/reorder - reorderSlides
 */

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import {
  createPresentation,
  listPresentations,
  getPresentation,
  updatePresentation,
  searchPresentations,
  archivePresentation,
  deletePresentation,
  listSlides,
  reorderSlides,
  generateManifest,
} from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function presentationRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  // POST / - Create presentation
  app.post('/', async (c) => {
    const body = await c.req.json();
    const result = await createPresentation(db, storage, body);
    broadcast('presentation:created', { presentationId: result.id });
    return c.json({ ok: true, data: result }, 201);
  });

  // GET / - List presentations
  app.get('/', async (c) => {
    const result = await listPresentations(db);
    return c.json({ ok: true, data: result });
  });

  // GET /search - Search presentations (BEFORE /:id to avoid matching 'search' as id)
  app.get('/search', async (c) => {
    const q = c.req.query('q') ?? '';
    const result = await searchPresentations(db, q);
    return c.json({ ok: true, data: result });
  });

  // GET /:id - Get presentation
  app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const result = await getPresentation(db, id);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    return c.json({ ok: true, data: result });
  });

  // PATCH /:id - Update presentation
  app.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json();
    const result = await updatePresentation(db, id, body);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    broadcast('presentation:updated', { presentationId: id });
    return c.json({ ok: true, data: result });
  });

  // POST /:id/archive - Archive presentation
  app.post('/:id/archive', async (c) => {
    const id = c.req.param('id');
    const result = await archivePresentation(db, id);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    broadcast('presentation:archived', { presentationId: id });
    return c.json({ ok: true, data: result });
  });

  // DELETE /:id - Delete presentation
  app.delete('/:id', async (c) => {
    const id = c.req.param('id');
    const result = await deletePresentation(db, storage, id);
    broadcast('presentation:deleted', { presentationId: id });
    return c.json({ ok: true, data: result });
  });

  // GET /:id/slides - List slides for a presentation
  app.get('/:id/slides', async (c) => {
    const id = c.req.param('id');
    const result = await listSlides(db, id);
    return c.json({ ok: true, data: result });
  });

  // PUT /:id/slides/reorder - Reorder slides
  app.put('/:id/slides/reorder', async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json();
    await reorderSlides(db, id, body.slideIds);
    // Structural change -- regenerate manifest
    await generateManifest(db, storage, id);
    broadcast('slides:reordered', { presentationId: id });
    return c.json({ ok: true, data: { reordered: true } });
  });

  return app;
}
