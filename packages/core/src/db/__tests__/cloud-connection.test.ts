/**
 * Cloud mode connection factory tests.
 *
 * Mocks postgres and drizzle-orm/postgres-js to verify
 * createDatabase({ mode: 'cloud', ... }) behavior without
 * needing a real Postgres server.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock postgres driver ─────────────────────────────────────────────────

const mockPostgresClient = { end: vi.fn() };
const mockPostgres = vi.fn().mockReturnValue(mockPostgresClient);

vi.mock('postgres', () => ({
  default: mockPostgres,
}));

// ── Mock drizzle-orm/postgres-js ─────────────────────────────────────────

const mockDrizzleInstance = { query: {}, select: vi.fn() };
const mockDrizzle = vi.fn().mockReturnValue(mockDrizzleInstance);

vi.mock('drizzle-orm/postgres-js', () => ({
  drizzle: mockDrizzle,
}));

// Import after mocks
import { createDatabase } from '../connection';

describe('createDatabase (cloud mode)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
    // Local mode uses PGLite -- we just verify it doesn't throw
    // (PGLite is not mocked, so this will actually try to create a PGLite instance)
    // We test that the local path doesn't call postgres
    const tmpDir = `/tmp/tedify-test-cloud-conn-${Date.now()}`;
    const db = createDatabase({ mode: 'local', dataDir: tmpDir });
    expect(db).toBeDefined();
    expect(mockPostgres).not.toHaveBeenCalled();
  });
});
