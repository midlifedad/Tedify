/**
 * Runtime migration runner for Tedify.
 *
 * Detects TEDIFY_MODE to use the appropriate database driver:
 * - 'local' (default): PGLite with filesystem persistence
 * - 'cloud': postgres.js for production Postgres (Neon, Supabase, etc.)
 *
 * Run via: pnpm db:migrate (or tsx packages/core/src/db/migrate.ts)
 */

const mode = process.env['TEDIFY_MODE'] ?? 'local';
const migrationsFolder = process.env['TEDIFY_MIGRATIONS_DIR'] ?? './drizzle';

async function runCloudMigrations() {
  const postgresModule = await import('postgres');
  const postgres = postgresModule.default;
  const { drizzle } = await import('drizzle-orm/postgres-js');
  const { migrate } = await import('drizzle-orm/postgres-js/migrator');

  const connectionUrl = process.env['DATABASE_URL'];
  if (!connectionUrl) {
    throw new Error('DATABASE_URL is required for cloud mode migrations');
  }

  console.log(`Running cloud migrations from ${migrationsFolder}...`);

  const client = postgres(connectionUrl, { ssl: 'prefer', max: 1 });
  const db = drizzle({ client });

  await migrate(db, { migrationsFolder });

  console.log('Cloud migrations complete.');
  await client.end();
}

async function runLocalMigrations() {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');

  const dataDir = process.env['TEDIFY_DATA_DIR'] ?? './data/pglite';

  console.log(`Running local migrations from ${migrationsFolder} on ${dataDir}...`);

  const client = new PGlite(dataDir);
  const db = drizzle({ client });

  await migrate(db, { migrationsFolder });

  console.log('Local migrations complete.');
  await client.close();
}

async function main() {
  if (mode === 'cloud') {
    await runCloudMigrations();
  } else {
    await runLocalMigrations();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
