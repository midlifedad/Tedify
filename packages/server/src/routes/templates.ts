/**
 * Template REST API routes.
 *
 * 3 template endpoints:
 *   GET    /            - listTemplates (optional ?category= query param)
 *   GET    /:id         - getTemplate
 *   POST   /:id/apply   - applyTemplate (creates slide, regenerates manifest, broadcasts)
 */

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import {
  listTemplates,
  getTemplate,
  applyTemplate,
  generateManifest,
} from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function templateRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  // GET / - List templates (optional ?category= filter)
  app.get('/', async (c) => {
    const category = c.req.query('category');
    const result = await listTemplates(db, category || undefined);
    return c.json({ ok: true, data: result });
  });

  // GET /:id - Get template by UUID
  app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const result = await getTemplate(db, id);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    return c.json({ ok: true, data: result });
  });

  // POST /:id/apply - Apply template to create slide
  app.post('/:id/apply', async (c) => {
    const templateId = c.req.param('id');
    const body = await c.req.json();
    const { presentationId, params = {}, options } = body;

    try {
      const slide = await applyTemplate(db, storage, templateId, presentationId, params, options);

      // Structural change -- regenerate manifest
      await generateManifest(db, storage, presentationId);

      broadcast('slide:created', { slideId: slide.id, presentationId });
      return c.json({ ok: true, data: slide }, 201);
    } catch (e) {
      return c.json({ ok: false, error: (e as Error).message }, 500);
    }
  });

  return app;
}
