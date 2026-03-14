/**
 * @tedify/cli - Command-line interface for Tedify presentation platform.
 *
 * Uses Commander.js with modular command registration via .addCommand().
 * Supports --json flag for structured JSON output envelope.
 */

import { Command } from 'commander';
import { createPresentationCommand } from './commands/presentation.js';
import { createSlideCommand } from './commands/slide.js';
import { createServeCommand } from './commands/serve.js';
import { createExportCommand } from './commands/export.js';
import { createTemplateCommand } from './commands/template.js';
import { createComponentCommand } from './commands/component.js';
import { createEmbedCommand } from './commands/embed.js';

const program = new Command();

program
  .name('tedify')
  .description('AI-powered presentation creation and management')
  .version('0.1.0')
  .option('--json', 'Output as structured JSON');

// Register noun commands via modular .addCommand()
program.addCommand(createPresentationCommand());
program.addCommand(createSlideCommand());
program.addCommand(createTemplateCommand());
program.addCommand(createComponentCommand());
program.addCommand(createEmbedCommand());

// Register top-level action commands
program.addCommand(createServeCommand());
program.addCommand(createExportCommand());

/**
 * Parse CLI arguments and execute the matching command.
 */
export async function run(): Promise<void> {
  await program.parseAsync(process.argv);
}

export { program };
