/**
 * Test helper for in-memory PGLite + Drizzle schema push.
 *
 * Creates an isolated in-memory database for each test.
 * Uses pushSchema() from drizzle-kit/api to apply the schema
 * programmatically (no migration files needed for tests).
 */

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from '../../db/schema';

export interface TestDb {
  db: ReturnType<typeof drizzle<typeof schema>>;
  client: PGlite;
  cleanup: () => Promise<void>;
}

/**
 * Create an in-memory PGLite database with schema applied.
 * Returns { db, client, cleanup } where cleanup closes the client.
 */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite(); // in-memory
  const db = drizzle({ client, schema });

  // Apply schema programmatically
  try {
    const { pushSchema } = await import('drizzle-kit/api');
    const { apply } = await pushSchema(schema, db as any);
    await apply();
  } catch {
    // Fallback: create tables via raw SQL if pushSchema is unavailable
    await client.exec(`
      CREATE TABLE IF NOT EXISTS presentations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id TEXT NOT NULL DEFAULT 'default-user',
        title TEXT NOT NULL,
        description TEXT,
        theme TEXT NOT NULL DEFAULT 'default',
        directory_path TEXT NOT NULL,
        is_archived BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS slides (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        presentation_id UUID NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
        position INTEGER NOT NULL,
        title TEXT,
        slide_type TEXT NOT NULL DEFAULT 'native',
        layout TEXT DEFAULT 'default',
        template_id UUID,
        markdown_filename TEXT NOT NULL,
        embed_source TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS templates (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        category TEXT,
        description TEXT,
        layout TEXT,
        markdown_template TEXT NOT NULL,
        parameters TEXT,
        component_ids TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS components (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        slug VARCHAR(255) NOT NULL UNIQUE,
        category TEXT NOT NULL,
        description TEXT,
        source_package TEXT,
        vue_component TEXT NOT NULL,
        parameters TEXT,
        dependencies TEXT,
        example_usage TEXT,
        is_installed BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS assets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        presentation_id UUID NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        type TEXT,
        storage_path TEXT,
        metadata TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
  }

  return {
    db,
    client,
    cleanup: async () => {
      await client.close();
    },
  };
}

/**
 * Close a test database. Alias for cleanup function.
 */
export async function cleanupTestDb(testDb: TestDb): Promise<void> {
  await testDb.cleanup();
}
