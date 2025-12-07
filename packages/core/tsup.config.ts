import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/styles.css'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  esbuildOptions(options) {
    options.loader = {
      ...options.loader,
      '.eta': 'text',
    };
  },
});
