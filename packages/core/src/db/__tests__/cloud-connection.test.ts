/**
 * Cloud mode connection factory tests.
 *
 * Mocks postgres and drizzle-orm/postgres-js to verify
 * createDatabase({ mode: 'cloud', ... }) behavior without
 * needing a real Postgres server.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock postgres driver ─────────────────────────────────────────────────
// vi.mock factories are hoisted -- cannot reference top-level variables.
// Use vi.fn() inline and retrieve mock references via dynamic import.

vi.mock('postgres', () => {
  const client = { end: vi.fn() };
  const postgresFn = vi.fn().mockReturnValue(client);
  return { default: postgresFn };
});

vi.mock('drizzle-orm/postgres-js', () => {
  const instance = { query: {}, select: vi.fn() };
  const drizzleFn = vi.fn().mockReturnValue(instance);
  return { drizzle: drizzleFn };
});

// Import after mocks
import { createDatabase } from '../connection';

describe('createDatabase (cloud mode)', () => {
  let mockPostgres: ReturnType<typeof vi.fn>;
  let mockDrizzle: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    // Retrieve mock references via dynamic import
    const pgModule = await import('postgres');
    mockPostgres = pgModule.default as unknown as ReturnType<typeof vi.fn>;
    const drizzleModule = await import('drizzle-orm/postgres-js');
    mockDrizzle = drizzleModule.drizzle as unknown as ReturnType<typeof vi.fn>;
  });

  it('creates a Drizzle instance with postgres.js driver', () => {
    const db = createDatabase({ mode: 'cloud', url: 'postgresql://user:pass@host:5432/db' });

    expect(mockPostgres).toHaveBeenCalledWith(
      'postgresql://user:pass@host:5432/db',
      expect.objectContaining({ ssl: 'prefer' })
    );
    expect(mockDrizzle).toHaveBeenCalled();
    expect(db).toBeDefined();
  });

  it('throws when url is missing in cloud mode', () => {
    expect(() => createDatabase({ mode: 'cloud' })).toThrow(
      'Cloud mode requires a database URL'
    );
  });

  it('still works in local mode (regression)', () => {
    // Local mode uses PGLite -- verify it doesn't call postgres
    const tmpDir = `/tmp/tedify-test-cloud-conn-${Date.now()}`;
    const db = createDatabase({ mode: 'local', dataDir: tmpDir });
    expect(db).toBeDefined();
    expect(mockPostgres).not.toHaveBeenCalled();
  });
});
