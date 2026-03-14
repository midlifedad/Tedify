import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    conditions: ['@tedify/source'],
    alias: {
      '@tedify/core': path.resolve(__dirname, 'packages/core/src/index.ts'),
    },
  },
  test: {
    globals: false,
    include: ['packages/*/src/**/*.test.ts'],
    environmentMatchGlobs: [['packages/dashboard/**', 'happy-dom']],
  },
});
