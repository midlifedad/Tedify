/**
 * Serve command for Tedify CLI.
 *
 * Launches a Slidev dev server for a given presentation.
 * Generates/updates the slides.md manifest before starting the server
 * to ensure content is current.
 *
 * Uses Slidev's programmatic API (createServer + resolveOptions) for
 * direct control over port, entry file, and server lifecycle.
 */

import { Command } from 'commander';
import path from 'node:path';
import { getPresentation, generateManifest } from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatError } from '../lib/output.js';

/**
 * Create the `tedify serve <id>` command.
 *
 * - Argument: <id> (presentation ID, required)
 * - Options: --port <port> (default 3030), --open (open browser, default false)
 *
 * Flow:
 *  1. Resolve DB + storage context
 *  2. Verify presentation exists
 *  3. Generate/update manifest (ensures slides.md is current)
 *  4. Resolve Slidev options with entry pointing to presentation's slides.md
 *  5. Create and start Slidev dev server
 *  6. Handle graceful shutdown on SIGINT
 */
export function createServeCommand(): Command {
  const cmd = new Command('serve')
    .description('Start a Slidev dev server for a presentation')
    .argument('<id>', 'Presentation ID')
    .option('--port <port>', 'Server port', '3030')
    .option('--open', 'Open browser automatically', false)
    .action(async (id: string, opts: { port: string; open: boolean }, command: Command) => {
      try {
        const { db, storage } = await getContext();

        // Verify presentation exists
        const pres = await getPresentation(db, id);
        if (!pres) {
          throw new Error(`Presentation not found: ${id}`);
        }

        // Generate/update manifest to ensure slides.md is current
        const result = await generateManifest(db, storage, id);

        // Resolve entry path to the presentation's slides.md
        const presDir = storage.getPresPath(id);
        const entry = path.resolve(presDir, 'slides.md');

        // Import Slidev programmatic API
        const { resolveOptions, createServer } = await import('@slidev/cli');

        // Resolve Slidev options
        const options = await resolveOptions({ entry }, 'dev');

        // Create and start dev server
        const port = parseInt(opts.port, 10);
        const server = await createServer(options, {
          server: { port, open: opts.open },
        });

        await server.listen();

        console.log(`Serving "${pres.title}" (${result.slideCount} slides) at http://localhost:${port}`);
        console.log('Press Ctrl+C to stop');

        // Handle graceful shutdown
        const shutdown = async () => {
          await server.close();
          process.exit(0);
        };

        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
