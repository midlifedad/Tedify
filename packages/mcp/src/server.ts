/**
 * McpServer factory with modular tool registration.
 *
 * Creates a McpServer instance, initializes the DB + storage context,
 * and registers all tool groups. Returns the server for transport binding.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getContext } from './lib/context.js';
import {
  registerPresentationTools,
  registerSlideTools,
  registerGenerationTools,
  registerTemplateTools,
  registerComponentTools,
  registerEmbedTools,
} from './tools/index.js';

import type { Database, StorageAdapter } from '@tedify/core';

export interface TedifyMcpServer {
  server: McpServer;
  db: Database;
  storage: StorageAdapter;
}

export async function createTedifyMcpServer(): Promise<TedifyMcpServer> {
  const server = new McpServer({
    name: 'tedify',
    version: '0.1.0',
  });

  const { db, storage } = await getContext();

  registerPresentationTools(server, db, storage);
  registerSlideTools(server, db, storage);
  registerGenerationTools(server, db, storage);
  registerTemplateTools(server, db, storage);
  registerComponentTools(server, db, storage);
  registerEmbedTools(server, db, storage);

  return { server, db, storage };
}
