/**
 * Lazy-init singleton for DB + storage context.
 *
 * On first call, creates a database and storage adapter based on
 * TEDIFY_MODE environment variable:
 * - 'local' (default): PGLite + LocalFSAdapter
 * - 'cloud': postgres.js + S3Adapter (Cloudflare R2)
 *
 * Subsequent calls return the same instances. resetContext() clears
 * the singletons for testing. setContext() allows injecting a
 * pre-built context (used in tests).
 *
 * Identical pattern to @tedify/cli context -- the server runs as
 * its own process with its own database instance.
 */

import {
  createDatabase,
  LocalFSAdapter,
  S3Adapter,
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
 * Uses TEDIFY_MODE env var to determine adapter mode:
 * - 'local' (default): PGLite + local filesystem
 * - 'cloud': postgres.js + Cloudflare R2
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
  const mode = process.env['TEDIFY_MODE'] ?? 'local';

  if (mode === 'cloud') {
    return initCloudContext();
  }

  return initLocalContext();
}

/** Cloud mode: postgres.js + S3Adapter, no pushSchema */
async function initCloudContext(): Promise<Context> {
  const db = createDatabase({
    mode: 'cloud',
    url: process.env['DATABASE_URL']!,
  });

  const storage = new S3Adapter({
    bucket: process.env['R2_BUCKET']!,
    accountId: process.env['R2_ACCOUNT_ID']!,
    accessKeyId: process.env['R2_ACCESS_KEY_ID']!,
    secretAccessKey: process.env['R2_SECRET_ACCESS_KEY']!,
    publicUrl: process.env['R2_PUBLIC_URL'],
  });

  return { db, storage };
}

/** Local mode: PGLite + LocalFSAdapter with schema push */
async function initLocalContext(): Promise<Context> {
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
