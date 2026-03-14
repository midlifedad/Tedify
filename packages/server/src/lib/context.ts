/**
 * Lazy-init singleton for DB + storage context.
 *
 * On first call, creates a PGLite database and LocalFSAdapter.
 * Subsequent calls return the same instances. resetContext() clears
 * the singletons for testing. setContext() allows injecting a
 * pre-built context (used in tests).
 *
 * Identical pattern to @tedify/cli context -- the server runs as
 * its own process with its own PGLite instance.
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

  // Push schema to ensure tables exist.
  // Uses dynamic import because drizzle-kit/api has CJS internals
  // that need special handling in different environments.
  try {
    const { pushSchema } = await import('drizzle-kit/api');
    const coreModule = await import('@tedify/core');
    const schema = {
      presentations: coreModule.presentations,
      slides: coreModule.slides,
      templates: coreModule.templates,
      components: coreModule.components,
      assets: coreModule.assets,
    };
    const { apply } = await pushSchema(schema, db as any);
    await apply();
  } catch {
    // Schema push may fail in certain environments (e.g., Vite bundled tests).
    // In production, the CLI's db-init command handles schema creation.
  }

  const storage = new LocalFSAdapter(storageDir);

  return { db, storage };
}

/**
 * Inject a pre-built context (for testing).
 */
export function setContext(ctx: Context): void {
  _context = ctx;
  _initPromise = null;
}

/**
 * Reset the context singleton (for testing).
 */
export function resetContext(): void {
  _context = null;
  _initPromise = null;
}
