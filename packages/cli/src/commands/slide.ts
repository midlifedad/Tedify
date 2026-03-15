/**
 * Slide commands for Tedify CLI.
 *
 * Provides all 7 slide CRUD operations:
 * - tedify slide create
 * - tedify slide get <id>
 * - tedify slide update <id>
 * - tedify slide delete <id>
 * - tedify slide reorder
 * - tedify slide duplicate <id>
 * - tedify slide list
 *
 * Structural operations (create, delete, reorder, duplicate) auto-regenerate
 * the slides.md manifest via generateManifest. Content-only updates (update)
 * do NOT regenerate -- Slidev picks up individual file changes directly.
 */

import { Command } from 'commander';
import {
  createSlide,
  getSlide,
  updateSlide,
  deleteSlide,
  reorderSlides,
  duplicateSlide,
  listSlides,
  generateManifest,
} from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatOutput, formatError } from '../lib/output.js';

export function createSlideCommand(): Command {
  const cmd = new Command('slide')
    .description('Manage slides within presentations');

  cmd
    .command('create')
    .description('Create a new slide')
    .requiredOption('--presentation <id>', 'Presentation ID')
    .requiredOption('--content <content>', 'Markdown content')
    .option('--title <title>', 'Slide title')
    .option('--layout <layout>', 'Slide layout')
    .option('--position <position>', 'Slide position (0-based)', parseInt)
    .action(async (opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await createSlide(db, storage, {
          presentationId: opts.presentation,
          content: opts.content,
          title: opts.title,
          layout: opts.layout,
          position: opts.position,
        });
        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, opts.presentation);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('get')
    .description('Get a slide by ID (with content)')
    .argument('<id>', 'Slide ID')
    .action(async (id, _opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await getSlide(db, storage, id);
        if (!result) {
          throw new Error(`Slide not found: ${id}`);
        }
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('update')
    .description('Update a slide (content edits do NOT trigger manifest regeneration)')
    .argument('<id>', 'Slide ID')
    .option('--content <content>', 'New Markdown content')
    .option('--title <title>', 'New title')
    .option('--layout <layout>', 'New layout')
    .action(async (id, opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await updateSlide(db, storage, id, {
          content: opts.content,
          title: opts.title,
          layout: opts.layout,
        });
        if (!result) {
          throw new Error(`Slide not found: ${id}`);
        }
        // NO regeneration on content-only edits (GEN-02)
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('delete')
    .description('Delete a slide')
    .argument('<id>', 'Slide ID')
    .action(async (id, _opts, command) => {
      try {
        const { db, storage } = await getContext();
        // Must get the slide BEFORE deletion to capture presentationId for regeneration
        const slide = await getSlide(db, storage, id);
        if (!slide) {
          throw new Error(`Slide not found: ${id}`);
        }
        const presentationId = slide.presentationId;
        const result = await deleteSlide(db, storage, id);
        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, presentationId);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('reorder')
    .description('Reorder slides within a presentation')
    .requiredOption('--presentation <id>', 'Presentation ID')
    .requiredOption('--ids <ids>', 'Comma-separated slide IDs in desired order')
    .action(async (opts, command) => {
      try {
        const { db, storage } = await getContext();
        const slideIds = opts.ids.split(',').map((s: string) => s.trim());
        await reorderSlides(db, opts.presentation, slideIds);
        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, opts.presentation);
        formatOutput({ reordered: true, slideIds }, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('duplicate')
    .description('Duplicate a slide')
    .argument('<id>', 'Slide ID')
    .action(async (id, _opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await duplicateSlide(db, storage, id);
        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, result.presentationId);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('list')
    .description('List all slides in a presentation')
    .requiredOption('--presentation <id>', 'Presentation ID')
    .action(async (opts, command) => {
      try {
        const { db } = await getContext();
        const result = await listSlides(db, opts.presentation);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
