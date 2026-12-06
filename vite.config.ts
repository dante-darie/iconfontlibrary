import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
import handlebars from './plugins/handlebars';

export default defineConfig({
  plugins: [tsconfigPaths(), handlebars()],
  resolve: {
    alias: {
      'opentype.js': 'opentype.js/dist/opentype.mjs'
    }
  },
  build: {
    lib: {
      entry: 'src/index.ts'
    },
    rollupOptions: {
      external: ['cheerio', 'svg-path-bbox', 'svgpath', 'handlebars', 'handlebars/runtime.js', 'opentype.js', 'unplugin', 'fs', 'path'],
      output: [
        {
          format: 'es',
          entryFileNames: '[name].mjs',
          chunkFileNames: 'shared.mjs',
          exports: 'named'
        },
        {
          format: 'cjs',
          entryFileNames: '[name].cjs',
          chunkFileNames: 'shared.cjs',
          exports: 'named'
        }
      ]
    }
  },
  test: {
    globals: true,
    restoreMocks: true,
    include: ['src/**/*.test.ts'],
    environment: 'node',
    coverage: {
      include: ['src/**'],
      exclude: ['src/index.ts', 'src/**/index.ts', 'src/plugins.ts', 'src/**/*.hbs', 'src/types/**'],
      thresholds: {
        lines: 98,
        functions: 98,
        branches: 95,
        statements: 98
      }
    }
  }
});
