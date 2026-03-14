/**
 * Presentation MCP tools registration.
 *
 * Registers 5 presentation tools on the McpServer:
 * create_presentation, list_presentations, get_presentation,
 * update_presentation, delete_presentation
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  createPresentation,
  listPresentations,
  getPresentation,
  updatePresentation,
  deletePresentation,
  type Database,
  type StorageAdapter,
} from '@tedify/core';

function jsonContent(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

function errorContent(message: string) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }],
    isError: true,
  };
}

export function registerPresentationTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'create_presentation',
    {
      description: 'Create a new presentation',
      inputSchema: {
        title: z.string().describe('Presentation title'),
        description: z.string().optional().describe('Presentation description'),
        theme: z.string().optional().describe('Slidev theme name'),
      },
    },
    async (args) => {
      const result = await createPresentation(db, storage, {
        title: args.title,
        description: args.description,
        theme: args.theme,
      });
      return jsonContent(result);
    },
  );

  server.registerTool(
    'list_presentations',
    {
      description: 'List all presentations',
    },
    async () => {
      const result = await listPresentations(db);
      return jsonContent(result);
    },
  );

  server.registerTool(
    'get_presentation',
    {
      description: 'Get a presentation by ID',
      inputSchema: {
        id: z.string().describe('Presentation UUID'),
      },
    },
    async (args) => {
      const result = await getPresentation(db, args.id);
      if (!result) {
        return errorContent(`Presentation not found: ${args.id}`);
      }
      return jsonContent(result);
    },
  );

  server.registerTool(
    'update_presentation',
    {
      description: 'Update a presentation',
      inputSchema: {
        id: z.string().describe('Presentation UUID'),
        title: z.string().optional().describe('New title'),
        description: z.string().optional().describe('New description'),
        theme: z.string().optional().describe('New theme'),
      },
    },
    async (args) => {
      const { id, ...input } = args;
      const result = await updatePresentation(db, id, input);
      if (!result) {
        return errorContent(`Presentation not found: ${id}`);
      }
      return jsonContent(result);
    },
  );

  server.registerTool(
    'delete_presentation',
    {
      description: 'Delete a presentation and all its slides',
      inputSchema: {
        id: z.string().describe('Presentation UUID'),
      },
    },
    async (args) => {
      const result = await deletePresentation(db, storage, args.id);
      return jsonContent(result);
    },
  );
}
