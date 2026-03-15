/**
 * Embed commands for Tedify CLI.
 *
 * Provides the embed create operation for Google Slides embeds:
 * - tedify embed create --presentation <id> --url <url>
 *
 * Structural operation auto-regenerates the slides.md manifest
 * via generateManifest.
 */

import { Command } from 'commander';
import { createEmbedSlide, generateManifest } from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatOutput, formatError } from '../lib/output.js';

export function createEmbedCommand(): Command {
  const cmd = new Command('embed')
    .description('Manage embedded slides (Google Slides)');

  cmd
    .command('create')
    .description('Create an embed slide from a Google Slides URL')
    .requiredOption('--presentation <id>', 'Presentation ID')
    .requiredOption('--url <url>', 'Google Slides URL (any format: edit, present, pub, embed, preview)')
    .option('--title <title>', 'Slide title')
    .option('--position <position>', 'Slide position (0-based)', parseInt)
    .action(async (opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await createEmbedSlide(db, storage, {
          presentationId: opts.presentation,
          url: opts.url,
          title: opts.title,
          position: opts.position,
        });
        // Auto-regenerate manifest on structural change
        await generateManifest(db, storage, opts.presentation);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
