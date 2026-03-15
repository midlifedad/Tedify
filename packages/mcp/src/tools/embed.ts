/**
 * Embed MCP tools registration.
 *
 * Registers the create_embed_slide tool on the McpServer.
 * Auto-regenerates the manifest after creating an embed slide.
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  createEmbedSlide,
  generateManifest,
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

export function registerEmbedTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'create_embed_slide',
    {
      description:
        'Embed a Google Slides presentation by URL into a Tedify presentation. ' +
        'The Google Slides presentation must be publicly shared ' +
        '("Anyone with the link can view") for the embed to display correctly.',
      inputSchema: {
        presentationId: z.string().describe('Presentation UUID'),
        url: z
          .string()
          .url()
          .describe(
            'Google Slides URL (any format: edit, present, pub, embed, preview)',
          ),
        title: z.string().optional().describe('Slide title (default: "Google Slides Embed")'),
        position: z.number().optional().describe('Slide position (0-based)'),
      },
    },
    async (args) => {
      try {
        const result = await createEmbedSlide(db, storage, {
          presentationId: args.presentationId,
          url: args.url,
          title: args.title,
          position: args.position,
        });

        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, args.presentationId);

        return jsonContent(result);
      } catch (e) {
        return errorContent((e as Error).message);
      }
    },
  );
}
