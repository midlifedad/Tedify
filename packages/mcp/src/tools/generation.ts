/**
 * Generation MCP tools registration.
 *
 * Registers 1 generation tool on the McpServer:
 * generate_manifest
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  generateManifest,
  type Database,
  type StorageAdapter,
} from '@tedify/core';

function jsonContent(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

export function registerGenerationTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'generate_manifest',
    {
      description: 'Regenerate the slides.md manifest for a presentation',
      inputSchema: {
        presentationId: z.string().describe('Presentation UUID'),
      },
    },
    async (args) => {
      const result = await generateManifest(db, storage, args.presentationId);
      return jsonContent(result);
    },
  );
}
