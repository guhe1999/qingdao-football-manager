import js from '@eslint/js'
import ts from 'typescript-eslint'
const layers = ['types', 'data', 'engine', 'state', 'ui']
export default ts.config(
  { ignores: ['dist/**', 'test-results/**', '.cache/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['scripts/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        document: 'readonly',
        window: 'readonly',
        indexedDB: 'readonly',
        localStorage: 'readonly',
      },
    },
  },
  ...layers.map((layer, index) => ({
    files: [`src/${layer}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                ...layers.slice(index + 1).flatMap((l) => [`**/${l}`, `**/${l}/**`]),
                '**/main',
                ...(index < 3
                  ? [
                      'react',
                      'react/**',
                      'react-dom',
                      'react-dom/**',
                      'zustand',
                      'zustand/**',
                      'idb-keyval',
                      'node:*',
                    ]
                  : []),
              ],
              message: '遵守 types ← data ← engine ← state ← ui 的依赖顺序',
            },
          ],
        },
      ],
      ...(index < 3
        ? {
            'no-restricted-globals': [
              'error',
              'document',
              'window',
              'navigator',
              'localStorage',
              'sessionStorage',
              'indexedDB',
              'globalThis',
              'Date',
              'performance',
              'crypto',
              'fetch',
              'location',
              'self',
              'setTimeout',
              'requestAnimationFrame',
            ],
            'no-restricted-properties': [
              'error',
              { object: 'Math', property: 'random' },
              { object: 'Date', property: 'now' },
            ],
            'no-restricted-syntax': [
              'error',
              'ImportExpression',
              'JSXElement',
              ...(index === 0
                ? [
                    'VariableDeclaration',
                    'FunctionDeclaration',
                    'ClassDeclaration',
                    'TSEnumDeclaration',
                  ]
                : []),
            ],
          }
        : {}),
    },
  })),
)
