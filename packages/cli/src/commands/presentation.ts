/**
 * Presentation commands for Tedify CLI.
 *
 * Provides all 7 presentation CRUD operations:
 * - tedify presentation create
 * - tedify presentation list
 * - tedify presentation get <id>
 * - tedify presentation update <id>
 * - tedify presentation search <query>
 * - tedify presentation archive <id>
 * - tedify presentation delete <id>
 */

import { Command } from 'commander';
import {
  createPresentation,
  listPresentations,
  getPresentation,
  updatePresentation,
  searchPresentations,
  archivePresentation,
  deletePresentation,
} from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatOutput, formatError } from '../lib/output.js';

export function createPresentationCommand(): Command {
  const cmd = new Command('presentation')
    .description('Manage presentations');

  cmd
    .command('create')
    .description('Create a new presentation')
    .requiredOption('--title <title>', 'Presentation title')
    .option('--description <description>', 'Presentation description')
    .option('--theme <theme>', 'Slidev theme')
    .action(async (opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await createPresentation(db, storage, {
          title: opts.title,
          description: opts.description,
          theme: opts.theme,
        });
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('list')
    .description('List all presentations')
    .action(async (_opts, command) => {
      try {
        const { db } = await getContext();
        const result = await listPresentations(db);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('get')
    .description('Get a presentation by ID')
    .argument('<id>', 'Presentation ID')
    .action(async (id, _opts, command) => {
      try {
        const { db } = await getContext();
        const result = await getPresentation(db, id);
        if (!result) {
          throw new Error(`Presentation not found: ${id}`);
        }
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('update')
    .description('Update a presentation')
    .argument('<id>', 'Presentation ID')
    .option('--title <title>', 'New title')
    .option('--description <description>', 'New description')
    .option('--theme <theme>', 'New theme')
    .action(async (id, opts, command) => {
      try {
        const { db } = await getContext();
        const result = await updatePresentation(db, id, {
          title: opts.title,
          description: opts.description,
          theme: opts.theme,
        });
        if (!result) {
          throw new Error(`Presentation not found: ${id}`);
        }
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('search')
    .description('Search presentations by title or description')
    .argument('<query>', 'Search query')
    .action(async (query, _opts, command) => {
      try {
        const { db } = await getContext();
        const result = await searchPresentations(db, query);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('archive')
    .description('Archive a presentation')
    .argument('<id>', 'Presentation ID')
    .action(async (id, _opts, command) => {
      try {
        const { db } = await getContext();
        const result = await archivePresentation(db, id);
        if (!result) {
          throw new Error(`Presentation not found: ${id}`);
        }
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('delete')
    .description('Delete a presentation')
    .argument('<id>', 'Presentation ID')
    .action(async (id, _opts, command) => {
      try {
        const { db, storage } = await getContext();
        const result = await deletePresentation(db, storage, id);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
