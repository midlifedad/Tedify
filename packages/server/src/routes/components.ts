/**
 * Component REST API routes.
 *
 * 3 component endpoints:
 *   GET    /           - listComponents (optional ?category= query param)
 *   GET    /search     - searchComponents (required ?q= query param) -- BEFORE /:slug
 *   GET    /:slug      - getComponentBySlug
 */

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import {
  listComponents,
  searchComponents,
  getComponentBySlug,
} from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function componentRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  // GET / - List components (optional ?category= filter)
  app.get('/', async (c) => {
    const category = c.req.query('category');
    const result = await listComponents(db, category || undefined);
    return c.json({ ok: true, data: result });
  });

  // GET /search - Search components (MUST be before /:slug to prevent collision)
  app.get('/search', async (c) => {
    const q = c.req.query('q') ?? '';
    const result = await searchComponents(db, q);
    return c.json({ ok: true, data: result });
  });

  // GET /:slug - Get component by slug
  app.get('/:slug', async (c) => {
    const slug = c.req.param('slug');
    const result = await getComponentBySlug(db, slug);
    if (!result) return c.json({ ok: false, error: 'Not found' }, 404);
    return c.json({ ok: true, data: result });
  });

  return app;
}
