/**
 * Generation REST API routes.
 *
 * 1 endpoint:
 *   POST /:presentationId - regenerate manifest
 */

import { Hono } from 'hono';
import type { Database, StorageAdapter } from '@tedify/core';
import { generateManifest } from '@tedify/core';
import type { BroadcastFn } from '../ws/index.js';

export function generationRoutes(
  db: Database,
  storage: StorageAdapter,
  broadcast: BroadcastFn
): Hono {
  const app = new Hono();

  // POST /:presentationId - Generate manifest
  app.post('/:presentationId', async (c) => {
    const presentationId = c.req.param('presentationId');
    const result = await generateManifest(db, storage, presentationId);
    broadcast('manifest:regenerated', {
      presentationId,
      slideCount: result.slideCount,
    });
    return c.json({ ok: true, data: result });
  });

  return app;
}
