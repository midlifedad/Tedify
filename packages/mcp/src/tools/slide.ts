/**
 * Slide MCP tools registration.
 *
 * Registers 4 slide tools on the McpServer:
 * create_slide, update_slide, delete_slide, list_slides
 *
 * Structural mutations (create, delete) auto-regenerate the manifest
 * following the same pattern as the CLI commands.
 */

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  createSlide,
  getSlide,
  updateSlide,
  deleteSlide,
  listSlides,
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

export function registerSlideTools(
  server: McpServer,
  db: Database,
  storage: StorageAdapter,
): void {
  server.registerTool(
    'create_slide',
    {
      description: 'Create a new slide in a presentation. Auto-regenerates the manifest.',
      inputSchema: {
        presentationId: z.string().describe('Presentation UUID'),
        content: z.string().describe('Slide markdown content'),
        title: z.string().optional().describe('Slide title'),
        layout: z.string().optional().describe('Slidev layout name'),
        position: z.number().optional().describe('Slide position (0-based)'),
      },
    },
    async (args) => {
      const result = await createSlide(db, storage, {
        presentationId: args.presentationId,
        content: args.content,
        title: args.title,
        layout: args.layout,
        position: args.position,
      });

      // Auto-regenerate manifest on structural change
      await generateManifest(db, storage, args.presentationId);

      return jsonContent(result);
    },
  );

  server.registerTool(
    'update_slide',
    {
      description: 'Update slide content or metadata. Does NOT regenerate manifest (content-only edit).',
      inputSchema: {
        id: z.string().describe('Slide UUID'),
        content: z.string().optional().describe('New markdown content'),
        title: z.string().optional().describe('New title'),
        layout: z.string().optional().describe('New layout'),
      },
    },
    async (args) => {
      const { id, ...input } = args;
      const result = await updateSlide(db, storage, id, input);
      if (!result) {
        return errorContent(`Slide not found: ${id}`);
      }
      return jsonContent(result);
    },
  );

  server.registerTool(
    'delete_slide',
    {
      description: 'Delete a slide. Auto-regenerates the manifest.',
      inputSchema: {
        id: z.string().describe('Slide UUID'),
      },
    },
    async (args) => {
      // Capture presentationId before deletion (same pattern as CLI)
      const slide = await getSlide(db, storage, args.id);
      if (!slide) {
        return errorContent(`Slide not found: ${args.id}`);
      }

      const presentationId = slide.presentationId;
      const result = await deleteSlide(db, storage, args.id);

      // Auto-regenerate manifest on structural change
      await generateManifest(db, storage, presentationId);

      return jsonContent(result);
    },
  );

  server.registerTool(
    'list_slides',
    {
      description: 'List all slides in a presentation',
      inputSchema: {
        presentationId: z.string().describe('Presentation UUID'),
      },
    },
    async (args) => {
      const result = await listSlides(db, args.presentationId);
      return jsonContent(result);
    },
  );
}
