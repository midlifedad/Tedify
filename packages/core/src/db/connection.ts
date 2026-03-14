/**
 * Database connection factory for Tedify.
 *
 * Creates PGLite-backed (local) or Postgres-backed (cloud) Drizzle instances.
 * Per research Pattern 2.
 */

import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/** Drizzle database instance type with full schema */
export type Database = ReturnType<typeof drizzlePglite<typeof schema>>;

export interface DatabaseConfig {
  mode: 'local' | 'cloud';
  /** PGLite data directory for local mode */
  dataDir?: string;
  /** Postgres connection URL for cloud mode */
  url?: string;
}

/**
 * Create a Drizzle database instance.
 *
 * Local mode: PGLite with filesystem persistence.
 * Cloud mode: Postgres via postgres.js driver (for Neon, Supabase, etc.).
 */
export function createDatabase(config: DatabaseConfig): Database {
  if (config.mode === 'local') {
    const dataDir = config.dataDir ?? './data/pglite';

    // Ensure data directory exists before PGLite init (Pitfall 3)
    fs.mkdirSync(dataDir, { recursive: true });

    const client = new PGlite(dataDir);
    return drizzlePglite({ client, schema });
  }

  // Cloud mode: postgres.js driver
  if (!config.url) {
    throw new Error('Cloud mode requires a database URL');
  }

  const client = postgres(config.url, { ssl: 'prefer' });
  // Type assertion at factory boundary -- Drizzle query builder API is
  // identical across drivers, but TypeScript infers different return types.
  return drizzlePostgres({ client, schema }) as unknown as Database;
}
