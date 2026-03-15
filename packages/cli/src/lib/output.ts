/**
 * Output formatting for Tedify CLI.
 *
 * Supports two modes:
 * - JSON: structured { ok, data, error } envelope via --json flag
 * - Human: readable console output with picocolors formatting
 */

import type { Command } from 'commander';
import pc from 'picocolors';

export interface JsonEnvelope<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

/**
 * Check whether --json mode is active on a command.
 */
export function isJsonMode(cmd: Command): boolean {
  // --json is a global option on the root program
  try {
    const globals = cmd.optsWithGlobals();
    if (globals.json) return true;
  } catch {
    // optsWithGlobals may not be available in all contexts
  }
  return false;
}

/**
 * Format and output successful data.
 *
 * In JSON mode: writes { ok: true, data } to stdout.
 * In human mode: renders data as readable text.
 */
export function formatOutput(data: unknown, cmd: Command): void {
  if (isJsonMode(cmd)) {
    const envelope: JsonEnvelope = { ok: true, data };
    process.stdout.write(JSON.stringify(envelope) + '\n');
    return;
  }

  renderHuman(data);
}

/**
 * Format and output an error.
 *
 * In JSON mode: writes { ok: false, error } to stdout.
 * In human mode: writes error message to stderr.
 * Always exits with code 1.
 */
export function formatError(error: Error, cmd: Command): void {
  if (isJsonMode(cmd)) {
    const envelope: JsonEnvelope = { ok: false, error: error.message };
    process.stdout.write(JSON.stringify(envelope) + '\n');
  } else {
    process.stderr.write(pc.red(`Error: ${error.message}`) + '\n');
  }
  process.exit(1);
}

/**
 * Render data in human-readable format.
 *
 * - Arrays: formatted as a simple table
 * - Objects: formatted as key-value pairs
 * - Primitives: printed directly
 */
function renderHuman(data: unknown): void {
  if (data === null || data === undefined) {
    return;
  }

  if (Array.isArray(data)) {
    if (data.length === 0) {
      console.log(pc.dim('(no results)'));
      return;
    }

    // Format as a table with headers from first item
    const first = data[0];
    if (typeof first === 'object' && first !== null) {
      const keys = Object.keys(first);
      // Header
      console.log(pc.bold(keys.join('\t')));
      // Rows
      for (const item of data) {
        const row = keys.map((k) => String((item as Record<string, unknown>)[k] ?? '')).join('\t');
        console.log(row);
      }
    } else {
      for (const item of data) {
        console.log(String(item));
      }
    }
    return;
  }

  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    for (const [key, value] of Object.entries(obj)) {
      console.log(`${pc.bold(key)}: ${String(value)}`);
    }
    return;
  }

  console.log(String(data));
}
