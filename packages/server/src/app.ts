/**
 * Hono app factory.
 *
 * Creates a configured Hono application with:
 * - CORS middleware (cross-origin dashboard access)
 * - WebSocket live reload setup
 * - REST routes for presentations, slides, and generation
 * - Health check endpoint
 *
 * Returns { app, injectWebSocket, broadcast } -- injectWebSocket must be
 * called on the HTTP server returned by serve() to complete WebSocket wiring.
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { serveStatic } from '@hono/node-server/serve-static';
import type { Database, StorageAdapter } from '@tedify/core';
import { presentationRoutes } from './routes/presentations.js';
import { slideRoutes } from './routes/slides.js';
import { generationRoutes } from './routes/generation.js';
import { templateRoutes } from './routes/templates.js';
import { componentRoutes } from './routes/components.js';
import { embedRoutes } from './routes/embeds.js';
import { setupWebSocket } from './ws/index.js';

export function createApp(db: Database, storage: StorageAdapter) {
  const app = new Hono();

  // Middleware
  app.use('*', cors());
  app.use('*', secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      frameSrc: ["'self'", 'https://docs.google.com'],
      connectSrc: ["'self'", 'wss:', 'ws:'],
    },
  }));

  // WebSocket live reload
  const { injectWebSocket, broadcast } = setupWebSocket(app);

  // REST routes (pass broadcast for mutation notifications)
  app.route('/api/presentations', presentationRoutes(db, storage, broadcast));
  app.route('/api/slides', slideRoutes(db, storage, broadcast));
  app.route('/api/generate', generationRoutes(db, storage, broadcast));
  app.route('/api/templates', templateRoutes(db, storage, broadcast));
  app.route('/api/components', componentRoutes(db, storage, broadcast));
  app.route('/api/embeds', embedRoutes(db, storage, broadcast));

  // Health check
  app.get('/api/health', (c) => c.json({ ok: true, version: '0.1.0' }));

  // Dashboard SPA: serve Vite build output from public/ with index.html fallback
  app.use('/assets/*', serveStatic({ root: './public' }));
  app.get('*', serveStatic({ root: './public', path: 'index.html' }));

  return { app, injectWebSocket, broadcast };
}
