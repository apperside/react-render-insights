import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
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
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', 'src/types.ts'],
      // Regression floor, set just under measured coverage — raise as it grows
      thresholds: {
        statements: 65,
        branches: 80,
        functions: 50,
        lines: 65,
      },
    },
  },
});
