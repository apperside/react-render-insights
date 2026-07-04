import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/build/**',
      'apps/**',
      'examples/**',
      'docs/**',
      '.worktrees/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['packages/core/src/**/*.{ts,tsx}'],
    rules: {
      // The project routes everything through utils/logger; console.warn is
      // allowed for the production-disable notice that must bypass the logger
      'no-console': ['error', { allow: ['warn'] }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // React fiber internals are untyped by nature; the public surface is
      // clean (see types.ts) but internals still narrow from any in places
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    // The logger is the sanctioned console gateway
    files: ['packages/core/src/utils/logger.ts'],
    rules: {
      'no-console': 'off',
    },
  }
);
