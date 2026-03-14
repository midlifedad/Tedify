/**
 * Unit tests for CLI output formatting.
 *
 * Tests the JSON envelope and human-readable output modes
 * without requiring a database or file system.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Command } from 'commander';
import { formatOutput, formatError, isJsonMode } from '../lib/output.js';

/** Create a mock Command that reports the given json mode */
function mockCommand(json: boolean): Command {
  const root = new Command('tedify');
  root.option('--json', 'Output as JSON');
  root.exitOverride();
  const sub = new Command('test');
  sub.action(() => { /* noop */ });
  root.addCommand(sub);
  // Set options by parsing just the relevant args
  // from: 'node' strips first two args (binary + script path)
  if (json) {
    root.parse(['node', 'tedify', '--json', 'test']);
  } else {
    root.parse(['node', 'tedify', 'test']);
  }
  return sub;
}

describe('isJsonMode', () => {
  it('returns true when --json flag is set', () => {
    const cmd = mockCommand(true);
    expect(isJsonMode(cmd)).toBe(true);
  });

  it('returns false when --json flag is not set', () => {
    const cmd = mockCommand(false);
    expect(isJsonMode(cmd)).toBe(false);
  });
});

describe('formatOutput', () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stdoutSpy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  });

  afterEach(() => {
    stdoutSpy.mockRestore();
  });

  it('outputs valid JSON envelope with ok:true in JSON mode', () => {
    const cmd = mockCommand(true);
    const data = { id: '123', title: 'Test' };
    formatOutput(data, cmd);

    expect(stdoutSpy).toHaveBeenCalledOnce();
    const output = stdoutSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(output.trim());
    expect(parsed).toEqual({ ok: true, data: { id: '123', title: 'Test' } });
  });

  it('outputs JSON envelope for arrays', () => {
    const cmd = mockCommand(true);
    const data = [{ id: '1' }, { id: '2' }];
    formatOutput(data, cmd);

    const output = stdoutSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(output.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toHaveLength(2);
  });

  it('writes human-readable output in non-JSON mode', () => {
    const cmd = mockCommand(false);
    const consoleSpy = vi.spyOn(console, 'log').mockReturnValue(undefined);

    formatOutput({ id: '123', title: 'Test' }, cmd);

    // In non-JSON mode, should NOT write JSON to stdout
    expect(stdoutSpy).not.toHaveBeenCalled();
    // Should write human-readable output via console.log
    expect(consoleSpy).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});

describe('formatError', () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;
  let exitSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stdoutSpy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
  });

  afterEach(() => {
    stdoutSpy.mockRestore();
    exitSpy.mockRestore();
  });

  it('outputs JSON envelope with ok:false in JSON mode', () => {
    const cmd = mockCommand(true);
    formatError(new Error('something broke'), cmd);

    const output = stdoutSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(output.trim());
    expect(parsed).toEqual({ ok: false, error: 'something broke' });
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('writes error to stderr in non-JSON mode', () => {
    const cmd = mockCommand(false);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockReturnValue(true);

    formatError(new Error('something broke'), cmd);

    expect(stderrSpy).toHaveBeenCalled();
    const output = stderrSpy.mock.calls[0][0] as string;
    expect(output).toContain('something broke');
    expect(exitSpy).toHaveBeenCalledWith(1);

    stderrSpy.mockRestore();
  });
});
