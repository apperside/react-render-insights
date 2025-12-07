import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  esbuildOptions(options) {
    // Configure esbuild to load .eta files as text and .css as text for runtime injection
    options.loader = {
      ...options.loader,
      '.eta': 'text',
      '.css': 'text',
    };
  },
});
