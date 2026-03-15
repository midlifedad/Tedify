/**
 * WebSocket setup for live reload.
 *
 * Provides a `setupWebSocket(app)` function that registers a `/ws` upgrade
 * route on the Hono app and returns `{ injectWebSocket, broadcast }`.
 *
 * - `injectWebSocket` must be called on the HTTP server returned by `serve()`
 *   to complete the WebSocket wiring (required by @hono/node-ws).
 * - `broadcast(event, data?)` sends `{ event, data, timestamp }` JSON to all
 *   connected WebSocket clients.
 */

import { createNodeWebSocket } from '@hono/node-ws';
import type { Hono } from 'hono';

export type BroadcastFn = (event: string, data?: unknown) => void;

export function setupWebSocket(app: Hono) {
  const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app: app as any });

  const clients = new Set<import('ws').WebSocket>();

  app.get(
    '/ws',
    upgradeWebSocket(() => ({
      onOpen(_event: unknown, ws: any) {
        clients.add(ws.raw);
      },
      onClose(_event: unknown, ws: any) {
        clients.delete(ws.raw);
      },
    }))
  );

  function broadcast(event: string, data?: unknown): void {
    const message = JSON.stringify({ event, data, timestamp: Date.now() });
    for (const client of clients) {
      try {
        client.send(message);
      } catch {
        clients.delete(client);
      }
    }
  }

  return { injectWebSocket, broadcast };
}
