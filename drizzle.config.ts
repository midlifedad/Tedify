import { defineConfig } from 'drizzle-kit';

const mode = process.env['TEDIFY_MODE'] ?? 'local';

export default defineConfig(
  mode === 'cloud'
    ? {
        out: './drizzle',
        schema: './packages/core/src/db/schema.ts',
        dialect: 'postgresql',
        dbCredentials: {
          url: process.env['DATABASE_URL']!,
        },
      }
    : {
        out: './drizzle',
        schema: './packages/core/src/db/schema.ts',
        dialect: 'postgresql',
        driver: 'pglite',
        dbCredentials: {
          url: './data/pglite',
        },
      }
);
