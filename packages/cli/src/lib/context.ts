/**
 * Lazy-init singleton for DB + storage context.
 *
 * On first call, creates a PGLite database and LocalFSAdapter.
 * Subsequent calls return the same instances. resetContext() clears
 * the singletons for testing.
 */

import {
  createDatabase,
  LocalFSAdapter,
  type Database,
  type StorageAdapter,
} from '@tedify/core';

export interface Context {
  db: Database;
  storage: StorageAdapter;
}

let _context: Context | null = null;
let _initPromise: Promise<Context> | null = null;

/**
 * Get the shared DB + storage context, initializing on first call.
 *
 * Uses TEDIFY_DATA_DIR env var for base data directory, defaulting
 * to ./data for both DB and storage subdirectories.
 */
export async function getContext(): Promise<Context> {
  if (_context) return _context;

  // Prevent concurrent initialization
  if (_initPromise) return _initPromise;

  _initPromise = initContext();
  _context = await _initPromise;
  _initPromise = null;
  return _context;
}

async function initContext(): Promise<Context> {
  const baseDir = process.env['TEDIFY_DATA_DIR'] ?? './data';
  const dbDir = `${baseDir}/pglite`;
  const storageDir = `${baseDir}/presentations`;

  const db = createDatabase({ mode: 'local', dataDir: dbDir });

  // Push schema to ensure tables exist
  try {
    const { pushSchema } = await import('drizzle-kit/api');
    const schema = await import('@tedify/core/db/schema');
    const schemaModule = schema.default ?? schema;
    // Extract only the table definitions
    const tables: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(schemaModule)) {
      if (value && typeof value === 'object' && 'getSQL' in (value as any)) {
        tables[key] = value;
      }
    }
    const { apply } = await pushSchema(
      Object.keys(tables).length > 0 ? tables : schemaModule,
      db as any,
    );
    await apply();
  } catch {
    // Schema may already be applied from a previous run
  }

  const storage = new LocalFSAdapter(storageDir);

  return { db, storage };
}

/**
 * Reset the context singleton (for testing).
 */
export function resetContext(): void {
  _context = null;
  _initPromise = null;
}
