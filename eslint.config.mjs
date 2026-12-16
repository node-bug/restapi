import js from '@eslint/js'
import prettierRecommended from 'eslint-plugin-prettier/recommended'

export default [
  js.configs.recommended,
  prettierRecommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
    },
    rules: {
      'linebreak-style': ['error', 'unix'],
      'no-plusplus': ['error', { allowForLoopAfterthoughts: true }],
      'max-len': [
        'error',
        {
          code: 120,
          ignoreUrls: true,
          ignorePattern: '^\\s*(test\\(|//)',
        },
      ],
    },
  },
  {
    ignores: ['node_modules', 'logs'],
  },
  {
    files: ['**/*.mjs'],
    languageOptions: {
      sourceType: 'module',
    },
  },
  {
    files: ['test/**/*.js'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
      },
    },
  },
]
