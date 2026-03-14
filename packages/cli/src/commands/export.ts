/**
 * Export command for Tedify CLI.
 *
 * Exports a presentation to PDF by generating the slides.md manifest
 * and delegating to `slidev export` CLI. Uses child_process.execFile
 * rather than the programmatic API because Slidev export needs its
 * own server lifecycle (Pitfall 4 in research).
 *
 * Options:
 * - --output <path>: output file path (default: sanitized title + .pdf)
 * - --with-clicks: export click animations as separate pages
 * - --dark: export in dark mode
 */

import { Command } from 'commander';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { getPresentation, generateManifest } from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatOutput, formatError } from '../lib/output.js';

/**
 * Create the `tedify export <id>` command.
 *
 * Flow:
 *  1. Resolve DB + storage context
 *  2. Verify presentation exists
 *  3. Generate/update manifest (ensures slides.md is current)
 *  4. Build slidev export CLI arguments
 *  5. Execute `npx slidev export <entry> --output <path>` via child_process
 *  6. Report success with output path
 */
export function createExportCommand(): Command {
  const cmd = new Command('export')
    .description('Export a presentation to PDF')
    .argument('<id>', 'Presentation ID')
    .option('--output <path>', 'Output file path')
    .option('--with-clicks', 'Export click animations as separate pages', false)
    .option('--dark', 'Export in dark mode', false)
    .action(async (id: string, opts: { output?: string; withClicks: boolean; dark: boolean }, command: Command) => {
      try {
        const { db, storage } = await getContext();

        // Verify presentation exists
        const pres = await getPresentation(db, id);
        if (!pres) {
          throw new Error(`Presentation not found: ${id}`);
        }

        // Generate/update manifest to ensure slides.md is current
        await generateManifest(db, storage, id);

        // Resolve entry path to the presentation's slides.md
        const presDir = storage.getPresPath(id);
        const entry = path.resolve(presDir, 'slides.md');

        // Build output filename: sanitized title + .pdf
        const outputPath = opts.output ?? `${pres.title.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`;

        // Build slidev export command arguments
        const args = ['slidev', 'export', entry, '--output', outputPath];

        if (opts.withClicks) {
          args.push('--with-clicks');
        }

        if (opts.dark) {
          args.push('--dark');
        }

        // Execute slidev export via child_process
        await new Promise<void>((resolve, reject) => {
          execFile('npx', args, { cwd: process.cwd() }, (error, _stdout, _stderr) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });

        // Report success
        formatOutput({ output: outputPath, presentationId: id, title: pres.title }, command);

        // Also log human-readable message if not in JSON mode
        const globals = command.optsWithGlobals();
        if (!globals.json) {
          console.log(`Exported to: ${outputPath}`);
        }
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
