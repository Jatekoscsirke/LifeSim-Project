import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/out/**', '**/release/**', 'docs/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Math.random is banned: all randomness must come from the seeded Rng.
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng from @hollow/shared.' },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // Layering: shared <- engine <- core <- desktop. The rules packages stay pure (no I/O,
  // no AI), and the game window only talks to the main process through the bridge.
  {
    files: ['packages/shared/src/**/*.ts', 'packages/engine/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@hollow/core', '@hollow/core/*', 'node:*', 'electron', 'better-sqlite3'],
              message: 'The rules packages must stay pure: no I/O, no AI, no Node APIs.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/shared/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@hollow/engine', '@hollow/core', 'node:*', 'electron'],
              message: '@hollow/shared is the bottom layer and imports no other package.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/desktop/src/renderer/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@hollow/core', '@hollow/engine', 'node:*', 'electron', '**/main/*'],
              message: 'The game window talks to the game only through window.hollow (shared/api).',
            },
            {
              group: ['@hollow/shared'],
              allowTypeImports: true,
              message: 'The game window may only import types from @hollow/shared.',
            },
          ],
        },
      ],
    },
  },
);
