import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import astroPlugin from 'eslint-plugin-astro';

/** @type {import('eslint').Linter.Config[]} */
export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.astro/**',
      'coverage/**',
      'test-results/**',
      'playwright-report/**',
      // Internal documentation, including the design handoff, is not site code.
      'docs/**',
    ],
  },

  // TypeScript files
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tsParser },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      'no-warning-comments': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': 'error',
    },
  },

  // Astro files: the plugin's flat recommended config
  ...astroPlugin.configs['flat/recommended'],

  // Astro extra rules layered on top
  {
    files: ['**/*.astro'],
    rules: {
      'no-warning-comments': 'error',
    },
  },
];
