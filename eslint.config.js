import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'js/vendor/'] },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
    },
  },
  { files: ['js/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**/*.mjs', 'tools/**/*.mjs', 'eslint.config.js'], languageOptions: { globals: globals.node } },
  // Le code exécuté dans la page par Playwright utilise aussi les globales du navigateur.
  { files: ['tests/e2e/**/*.mjs', 'tests/online/partie.e2e.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
