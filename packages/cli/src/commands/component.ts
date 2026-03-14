/**
 * Component commands for Tedify CLI.
 *
 * Provides 5 component operations:
 * - tedify component list
 * - tedify component search <query>
 * - tedify component get <slug>
 * - tedify component register
 * - tedify component install <slug>
 */

import { Command } from 'commander';
import {
  listComponents,
  searchComponents,
  getComponentBySlug,
  registerComponent,
  getComponentDeps,
  type ComponentParameter,
} from '@tedify/core';
import { getContext } from '../lib/context.js';
import { formatOutput, formatError } from '../lib/output.js';

/**
 * Parse a variadic --param value in "name:type:desc:required" format
 * into a ComponentParameter object.
 */
function parseParamDef(raw: string): ComponentParameter {
  const parts = raw.split(':');
  return {
    name: parts[0] ?? '',
    type: (parts[1] as ComponentParameter['type']) ?? 'string',
    description: parts[2] ?? '',
    required: parts[3] === 'true',
  };
}

export function createComponentCommand(): Command {
  const cmd = new Command('component')
    .description('Manage component registry');

  cmd
    .command('list')
    .description('List all components')
    .option('--category <category>', 'Filter by category')
    .action(async (opts, command) => {
      try {
        const { db } = await getContext();
        const result = await listComponents(db, opts.category);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('search')
    .description('Search components by keyword')
    .argument('<query>', 'Search query')
    .action(async (query, _opts, command) => {
      try {
        const { db } = await getContext();
        const result = await searchComponents(db, query);
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('get')
    .description('Get a component by slug')
    .argument('<slug>', 'Component slug')
    .action(async (slug, _opts, command) => {
      try {
        const { db } = await getContext();
        const result = await getComponentBySlug(db, slug);
        if (!result) {
          throw new Error(`Component not found: ${slug}`);
        }
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('register')
    .description('Register a custom component')
    .requiredOption('--name <name>', 'Component name')
    .requiredOption('--slug <slug>', 'Component slug (unique identifier)')
    .requiredOption('--category <category>', 'Component category')
    .requiredOption('--vue-component <vueComponent>', 'Vue component tag')
    .option('--description <description>', 'Component description')
    .option('--source-package <sourcePackage>', 'Source npm package')
    .option('--example <example>', 'Example usage markdown')
    .option('--dep <deps...>', 'npm dependencies')
    .option('--param <params...>', 'Parameters as "name:type:description:required"')
    .action(async (opts, command) => {
      try {
        const { db } = await getContext();
        const parameters = opts.param
          ? opts.param.map(parseParamDef)
          : undefined;

        const result = await registerComponent(db, {
          name: opts.name,
          slug: opts.slug,
          category: opts.category,
          vueComponent: opts.vueComponent,
          description: opts.description,
          sourcePackage: opts.sourcePackage,
          exampleUsage: opts.example,
          dependencies: opts.dep,
          parameters,
        });
        formatOutput(result, command);
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  cmd
    .command('install')
    .description('Show install command for component dependencies')
    .argument('<slug>', 'Component slug')
    .option('--presentation-id <id>', 'Presentation ID (for context)')
    .action(async (slug, _opts, command) => {
      try {
        const { db } = await getContext();
        const component = await getComponentBySlug(db, slug);
        if (!component) {
          throw new Error(`Component not found: ${slug}`);
        }
        const deps = getComponentDeps(component);
        if (deps.length === 0) {
          formatOutput({ component: slug, message: 'No dependencies to install' }, command);
        } else {
          formatOutput({ component: slug, installCommand: `pnpm add ${deps.join(' ')}`, dependencies: deps }, command);
        }
      } catch (e) {
        formatError(e as Error, command);
      }
    });

  return cmd;
}
