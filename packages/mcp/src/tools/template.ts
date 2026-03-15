/**
 * Template MCP tools registration.
 *
 * Registers 2 template tools on the McpServer:
 * list_templates, apply_template
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  listTemplates,
  applyTemplate,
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

export function registerTemplateTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'list_templates',
    {
      description: 'List available slide templates. Optionally filter by category (intro, content, closing).',
      inputSchema: {
        category: z.string().optional().describe('Filter by category'),
      },
    },
    async (args) => {
      const result = await listTemplates(db, args.category);
      return jsonContent(result);
    },
  );

  server.registerTool(
    'apply_template',
    {
      description: 'Apply a template to create a new slide in a presentation. Auto-regenerates the manifest.',
      inputSchema: {
        templateId: z.string().describe('Template UUID'),
        presentationId: z.string().describe('Presentation UUID'),
        params: z.record(z.string()).optional().default({}).describe('Template parameter values as key-value pairs'),
      },
    },
    async (args) => {
      try {
        const slide = await applyTemplate(
          db,
          storage,
          args.templateId,
          args.presentationId,
          args.params,
        );

        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, args.presentationId);

        return jsonContent(slide);
      } catch (e) {
        return errorContent((e as Error).message);
      }
    },
  );
}
