import { defineConfig } from 'vite';
import { resolve } from 'path';
import { copyFileSync } from 'fs';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    // Handle .eta files as raw text (replaces tsup's esbuild loader)
    {
      name: 'eta-raw-loader',
      transform(code, id) {
        if (id.endsWith('.eta')) {
          return {
            code: `export default ${JSON.stringify(code)};`,
            map: null,
          };
        }
      },
    },
    // Generate TypeScript declarations
    dts({
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/__tests__/**'],
      rollupTypes: true,
      insertTypesEntry: true,
    }),
    // Copy CSS to dist after build
    {
      name: 'copy-styles',
      closeBundle() {
        copyFileSync(
          resolve(__dirname, 'src/styles.css'),
          resolve(__dirname, 'dist/styles.css')
        );
      },
    },
  ],
  build: {
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        'babel-plugin': resolve(__dirname, 'src/babel-plugin/index.ts'),
        react: resolve(__dirname, 'src/react.tsx'),
      },
      formats: ['es', 'cjs'],
      fileName: (format, entryName) => `${entryName}.${format === 'es' ? 'mjs' : 'js'}`,
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'eta', '@babel/types', '@babel/core'],
    },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    minify: 'esbuild',
  },
  resolve: {
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.eta'],
  },
});
