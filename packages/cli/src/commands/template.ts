/**
 * Template commands for Tedify CLI.
 *
 * Provides 4 template operations:
 * - tedify template list
 * - tedify template get <id>
 * - tedify template apply
 * - tedify template create
 */

import { Command } from 'commander';
import {
  listTemplates,
  getTemplate,
  applyTemplate,
  createTemplate,
  generateManifest,
  type TemplateParameter,
} from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatOutput, formatError } from '../lib/output.js';

/**
 * Parse a variadic --param value in "name:type:desc:required" format
 * into a TemplateParameter object.
 */
function parseParamDef(raw: string): TemplateParameter {
  const parts = raw.split(':');
  return {
    name: parts[0] ?? '',
    type: (parts[1] as TemplateParameter['type']) ?? 'string',
    description: parts[2] ?? '',
    required: parts[3] === 'true',
  };
}

/**
 * Parse a variadic --param value in "key=value" format (for apply).
 */
function parseKeyValue(pairs: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      result[pair.slice(0, eqIndex)] = pair.slice(eqIndex + 1);
    }
  }
  return result;
}

export function createTemplateCommand(): Command {
  const cmd = new Command('template')
    .description('Manage slide templates');

  cmd
    .command('list')
    .description('List all templates')
    .option('--category <category>', 'Filter by category')
    .action(async (opts, command) => {
      try {
        const { db } = await getContext();
        const result = await listTemplates(db, opts.category);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('get')
    .description('Get a template by ID')
    .argument('<id>', 'Template ID')
    .action(async (id, _opts, command) => {
      try {
        const { db } = await getContext();
        const result = await getTemplate(db, id);
        if (!result) {
          throw new Error(`Template not found: ${id}`);
        }
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('apply')
    .description('Apply a template to create a slide')
    .requiredOption('--template-id <id>', 'Template ID')
    .requiredOption('--presentation-id <id>', 'Presentation ID')
    .option('--param <params...>', 'Parameters as key=value pairs')
    .option('--position <position>', 'Slide position (0-based)', parseInt)
    .option('--title <title>', 'Slide title')
    .action(async (opts, command) => {
      try {
        const { db, storage } = await getContext();
        const params = opts.param ? parseKeyValue(opts.param) : {};
        const slide = await applyTemplate(
          db,
          storage,
          opts.templateId,
          opts.presentationId,
          params,
          { position: opts.position, title: opts.title }
        );

        // Auto-regenerate manifest after template application (structural change)
        await generateManifest(db, storage, opts.presentationId);

        formatOutput(slide, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('create')
    .description('Create a custom template')
    .requiredOption('--name <name>', 'Template name')
    .requiredOption('--markdown <markdown>', 'Markdown template with <<param>> placeholders')
    .option('--category <category>', 'Template category')
    .option('--description <description>', 'Template description')
    .option('--layout <layout>', 'Slidev layout name')
    .option('--param <params...>', 'Parameters as "name:type:description:required"')
    .action(async (opts, command) => {
      try {
        const { db } = await getContext();
        const parameters = opts.param
          ? opts.param.map(parseParamDef)
          : undefined;

        const result = await createTemplate(db, {
          name: opts.name,
          markdownTemplate: opts.markdown,
          category: opts.category,
          description: opts.description,
          layout: opts.layout,
          parameters,
        });
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
