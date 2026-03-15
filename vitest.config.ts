import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';

export default defineConfig({
  plugins: [vue()],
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
