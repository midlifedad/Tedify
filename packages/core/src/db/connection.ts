/**
 * Database connection factory for Tedify.
 *
 * Creates PGLite-backed (local) or Postgres-backed (cloud) Drizzle instances.
 * Per research Pattern 2.
 */

import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from './schema';

/** Drizzle database instance type with full schema */
export type Database = ReturnType<typeof drizzle<typeof schema>>;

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
 * Cloud mode: Not implemented yet (Phase 7).
 */
export function createDatabase(config: DatabaseConfig): Database {
  if (config.mode === 'local') {
    const dataDir = config.dataDir ?? './data/pglite';

    // Ensure data directory exists before PGLite init (Pitfall 3)
    fs.mkdirSync(dataDir, { recursive: true });

    const client = new PGlite(dataDir);
    return drizzle({ client, schema });
  }

  // Cloud mode (Phase 7):
  // import { drizzle } from 'drizzle-orm/postgres-js';
  // import postgres from 'postgres';
  // const client = postgres(config.url!);
  // return drizzle({ client, schema });
  throw new Error('Cloud mode not implemented yet');
}
