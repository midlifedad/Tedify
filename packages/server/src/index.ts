/**
 * @tedify/server entry point.
 *
 * Starts the Hono HTTP API server with WebSocket live reload.
 * Uses the shared context pattern (PGLite + LocalFS) for DB and storage.
 */

import { serve } from '@hono/node-server';
import { getContext } from './lib/context.js';
import { createApp } from './app.js';

async function main() {
  const { db, storage } = await getContext();
  const { app, injectWebSocket } = createApp(db, storage);

  const port = Number(process.env['PORT'] ?? 3100);

  const server = serve({
    fetch: app.fetch,
    port,
  });

  // Required by @hono/node-ws to complete WebSocket wiring
  injectWebSocket(server);

  console.log(`Tedify server running on http://localhost:${port}`);
  console.log(`WebSocket available at ws://localhost:${port}/ws`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
