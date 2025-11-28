import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  esbuildOptions(options) {
    // Configure esbuild to load .eta files as text
    options.loader = {
      ...options.loader,
      '.eta': 'text',
    };
  },
});
