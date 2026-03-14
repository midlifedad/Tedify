/**
 * Component MCP tools registration.
 *
 * Registers 3 component tools on the McpServer:
 * list_components, search_components, get_component
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  listComponents,
  searchComponents,
  getComponentBySlug,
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

export function registerComponentTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'list_components',
    {
      description: 'List available Vue components. Optionally filter by category (backgrounds, text-animations, 3d, data-viz, interactive, layout).',
      inputSchema: {
        category: z.string().optional().describe('Filter by category'),
      },
    },
    async (args) => {
      const result = await listComponents(db, args.category);
      return jsonContent(result);
    },
  );

  server.registerTool(
    'search_components',
    {
      description: 'Search components by keyword. Matches against name and description.',
      inputSchema: {
        query: z.string().describe('Search keyword'),
      },
    },
    async (args) => {
      const result = await searchComponents(db, args.query);
      return jsonContent(result);
    },
  );

  server.registerTool(
    'get_component',
    {
      description: 'Get full details of a component by slug, including parameters, dependencies, and example usage.',
      inputSchema: {
        slug: z.string().describe('Component slug'),
      },
    },
    async (args) => {
      const result = await getComponentBySlug(db, args.slug);
      if (!result) {
        return errorContent(`Component not found: ${args.slug}`);
      }
      return jsonContent(result);
    },
  );
}
