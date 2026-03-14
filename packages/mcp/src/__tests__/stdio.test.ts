/**
 * Verification that stdout is redirected to stderr.
 *
 * MCP servers communicate over stdio (JSON-RPC on stdout). Any stray
 * console.log() calls would corrupt the protocol. The entry point
 * must redirect console.log to console.error as its very first line.
 */

import { describe, it, expect, afterEach } from 'vitest';

describe('stdout redirection', () => {
  it('console.log is redirected to console.error after redirect assignment', () => {
    // Save originals
    const originalLog = console.log;
    const originalError = console.error;

    try {
      // Simulate what index.ts does as its first line
      console.log = console.error;

      // After redirect, console.log should be the same function as console.error
      expect(console.log).toBe(console.error);
    } finally {
      // Restore
      console.log = originalLog;
      console.error = originalError;
    }
  });

  it('no stdout output occurs from console.log after redirect', () => {
    const originalLog = console.log;
    const originalError = console.error;
    const originalStdoutWrite = process.stdout.write;
    let stdoutCalled = false;

    try {
      // Intercept stdout.write
      process.stdout.write = ((...args: any[]) => {
        stdoutCalled = true;
        return true;
      }) as any;

      // Apply redirect
      console.log = console.error;

      // console.log should now go to stderr, not stdout
      // (console.error writes to process.stderr, not process.stdout)
      console.log('test message');

      expect(stdoutCalled).toBe(false);
    } finally {
      process.stdout.write = originalStdoutWrite;
      console.log = originalLog;
      console.error = originalError;
    }
  });

  it('index.ts has console.log redirect as first executable line', async () => {
    const { readFile } = await import('node:fs/promises');
    const { resolve } = await import('node:path');

    const indexPath = resolve(import.meta.dirname, '..', 'index.ts');
    const content = await readFile(indexPath, 'utf-8');
    const lines = content.split('\n');

    // First line should be shebang, second should be the redirect
    const executableLines = lines.filter(
      (l) => l.trim() && !l.startsWith('#!') && !l.startsWith('//'),
    );

    expect(executableLines[0]).toBe('console.log = console.error;');
  });
});
