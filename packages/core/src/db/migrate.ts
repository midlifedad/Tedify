/**
 * Runtime migration runner for Tedify.
 *
 * Run via: pnpm db:migrate (or tsx packages/core/src/db/migrate.ts)
 */

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

const dataDir = process.env.TEDIFY_DATA_DIR ?? './data/pglite';
const migrationsFolder = process.env.TEDIFY_MIGRATIONS_DIR ?? './drizzle';

async function main() {
  console.log(`Running migrations from ${migrationsFolder} on ${dataDir}...`);

  const client = new PGlite(dataDir);
  const db = drizzle({ client });

  await migrate(db, { migrationsFolder });

  console.log('Migrations complete.');
  await client.close();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
