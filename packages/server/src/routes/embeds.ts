/**
 * Embed REST API routes.
 *
 * 1 embed endpoint:
 *   POST / - createEmbedSlide (auto-regenerates manifest, broadcasts)
 */

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import { createEmbedSlide, generateManifest } from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function embedRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  // POST / - Create embed slide from Google Slides URL
  app.post('/', async (c) => {
    const body = await c.req.json();

    try {
      const result = await createEmbedSlide(db, storage, body);

      // Structural change -- regenerate manifest
      await generateManifest(db, storage, body.presentationId);

      broadcast('embed:created', {
        slideId: result.id,
        presentationId: body.presentationId,
      });

      return c.json({ ok: true, data: result }, 201);
    } catch (e) {
      // URL parse errors are client errors (400)
      return c.json({ ok: false, error: (e as Error).message }, 400);
    }
  });

  return app;
}
