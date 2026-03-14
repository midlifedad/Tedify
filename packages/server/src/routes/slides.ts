/**
 * Slide REST API routes.
 *
 * 5 slide endpoints:
 *   POST   /              - createSlide (auto-regenerates manifest)
 *   GET    /:id           - getSlide (with content from storage)
 *   PATCH  /:id           - updateSlide (NO manifest regen per GEN-02)
 *   DELETE /:id           - deleteSlide (auto-regenerates manifest)
 *   POST   /:id/duplicate - duplicateSlide (auto-regenerates manifest)
 */

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import {
  createSlide,
  getSlide,
  updateSlide,
  deleteSlide,
  duplicateSlide,
  generateManifest,
} from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function slideRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  // POST / - Create slide (structural change -> regenerate manifest)
  app.post('/', async (c) => {
    const body = await c.req.json();
    const result = await createSlide(db, storage, body);
    // Structural change -- regenerate manifest
    await generateManifest(db, storage, body.presentationId);
    broadcast('slide:created', { slideId: result.id, presentationId: body.presentationId });
    return c.json({ ok: true, data: result }, 201);
  });

  // GET /:id - Get slide with content
  app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const result = await getSlide(db, storage, id);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    return c.json({ ok: true, data: result });
  });

  // PATCH /:id - Update slide (content-only, no manifest regen per GEN-02)
  app.patch('/:id', async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json();
    const result = await updateSlide(db, storage, id, body);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    broadcast('slide:updated', { slideId: id, presentationId: result.presentationId });
    return c.json({ ok: true, data: result });
  });

  // DELETE /:id - Delete slide (structural change -> regenerate manifest)
  app.delete('/:id', async (c) => {
    const id = c.req.param('id');
    // Must get slide FIRST to capture presentationId before deletion
    const existing = await getSlide(db, storage, id);
    if (!existing) return c.json({ ok: false, error: 'Not found' }, 404);
    const result = await deleteSlide(db, storage, id);
    // Regenerate manifest after deletion
    await generateManifest(db, storage, existing.presentationId);
    broadcast('slide:deleted', { slideId: id, presentationId: existing.presentationId });
    return c.json({ ok: true, data: result });
  });

  // POST /:id/duplicate - Duplicate slide (structural change -> regenerate manifest)
  app.post('/:id/duplicate', async (c) => {
    const id = c.req.param('id');
    const result = await duplicateSlide(db, storage, id);
    // Regenerate manifest after duplication
    await generateManifest(db, storage, result.presentationId);
    broadcast('slide:duplicated', { slideId: result.id, presentationId: result.presentationId });
    return c.json({ ok: true, data: result }, 201);
  });

  return app;
}
