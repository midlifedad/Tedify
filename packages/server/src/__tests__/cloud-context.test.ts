/**
 * Cloud mode context initialization tests.
 *
 * Verifies that server context correctly detects TEDIFY_MODE=cloud
 * and instantiates S3Adapter + postgres.js database instead of
 * LocalFSAdapter + PGLite.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mock @tedify/core ────────────────────────────────────────────────────
// vi.mock factories are hoisted -- cannot reference top-level variables.

vi.mock('@tedify/core', () => {
  const db = { query: {}, select: vi.fn() };
  return {
    createDatabase: vi.fn().mockReturnValue(db),
    LocalFSAdapter: vi.fn().mockImplementation(() => ({ type: 'local' })),
    S3Adapter: vi.fn().mockImplementation(() => ({ type: 's3' })),
    presentations: {},
    slides: {},
    templates: {},
    components: {},
    assets: {},
  };
});

// Mock drizzle-kit/api to prevent actual schema pushes
vi.mock('drizzle-kit/api', () => ({
  pushSchema: vi.fn().mockResolvedValue({
    apply: vi.fn().mockResolvedValue(undefined),
  }),
}));

import { getContext, resetContext } from '../lib/context';

describe('Server context (cloud mode)', () => {
  const savedEnv: Record<string, string | undefined> = {};
  let createDatabase: ReturnType<typeof vi.fn>;
  let LocalFSAdapter: ReturnType<typeof vi.fn>;
  let S3Adapter: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    resetContext();
    vi.clearAllMocks();
    // Retrieve mock references via dynamic import
    const core = await import('@tedify/core');
    createDatabase = core.createDatabase as unknown as ReturnType<typeof vi.fn>;
    LocalFSAdapter = core.LocalFSAdapter as unknown as ReturnType<typeof vi.fn>;
    S3Adapter = core.S3Adapter as unknown as ReturnType<typeof vi.fn>;
    // Save env vars
    for (const key of ['TEDIFY_MODE', 'DATABASE_URL', 'TEDIFY_DATA_DIR', 'R2_BUCKET', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_PUBLIC_URL']) {
      savedEnv[key] = process.env[key];
    }
  });

  afterEach(() => {
    // Restore env vars
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
    resetContext();
  });

  it('uses S3Adapter + cloud database when TEDIFY_MODE=cloud', async () => {
    process.env['TEDIFY_MODE'] = 'cloud';
    process.env['DATABASE_URL'] = 'postgresql://user:pass@host:5432/tedify';
    process.env['R2_BUCKET'] = 'tedify-assets';
    process.env['R2_ACCOUNT_ID'] = 'abc123';
    process.env['R2_ACCESS_KEY_ID'] = 'AKIATEST';
    process.env['R2_SECRET_ACCESS_KEY'] = 'secret123';
    process.env['R2_PUBLIC_URL'] = 'https://cdn.example.com';

    const ctx = await getContext();

    expect(createDatabase).toHaveBeenCalledWith({
      mode: 'cloud',
      url: 'postgresql://user:pass@host:5432/tedify',
    });
    expect(S3Adapter).toHaveBeenCalledWith({
      bucket: 'tedify-assets',
      accountId: 'abc123',
      accessKeyId: 'AKIATEST',
      secretAccessKey: 'secret123',
      publicUrl: 'https://cdn.example.com',
    });
    expect(ctx.db).toBeDefined();
    expect(ctx.storage).toBeDefined();
  });

  it('uses LocalFSAdapter + local database when TEDIFY_MODE=local', async () => {
    process.env['TEDIFY_MODE'] = 'local';
    delete process.env['DATABASE_URL'];

    const ctx = await getContext();

    expect(createDatabase).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'local' })
    );
    expect(LocalFSAdapter).toHaveBeenCalled();
    expect(ctx.db).toBeDefined();
    expect(ctx.storage).toBeDefined();
  });

  it('defaults to local mode when TEDIFY_MODE is unset', async () => {
    delete process.env['TEDIFY_MODE'];

    const ctx = await getContext();

    expect(createDatabase).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'local' })
    );
    expect(LocalFSAdapter).toHaveBeenCalled();
    expect(ctx.db).toBeDefined();
  });

  it('does not call pushSchema in cloud mode', async () => {
    process.env['TEDIFY_MODE'] = 'cloud';
    process.env['DATABASE_URL'] = 'postgresql://user:pass@host:5432/tedify';
    process.env['R2_BUCKET'] = 'tedify-assets';
    process.env['R2_ACCOUNT_ID'] = 'abc123';
    process.env['R2_ACCESS_KEY_ID'] = 'AKIATEST';
    process.env['R2_SECRET_ACCESS_KEY'] = 'secret123';

    await getContext();

    const { pushSchema } = await import('drizzle-kit/api');
    expect(pushSchema).not.toHaveBeenCalled();
  });
});
