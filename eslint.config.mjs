import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import { createNodeResolver, flatConfigs as importConfigs } from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import prettier from 'eslint-config-prettier';

export default [
  {
    files: ['src/**/*.ts']
  },
  js.configs.recommended,
  importConfigs.recommended,
  importConfigs.typescript,
  ...tsPlugin.configs['flat/recommended'],
  prettier,
  {
    files: ['src/**/*.ts'],
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver({
          alwaysTryTypes: true,
          extensions: ['.ts', '.tsx']
        }),
        createNodeResolver()
      ]
    },
    rules: {
      'no-unused-vars': 'off',
      'no-case-declarations': 'off',
      '@typescript-eslint/no-unused-vars': 'warn',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-namespace': 'off',
      'import-x/no-named-default': 'off',
      'import-x/no-unresolved': 'error',
      'import-x/no-named-as-default-member': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/explicit-member-accessibility': [
        'warn',
        {
          accessibility: 'explicit',
          overrides: {
            constructors: 'off'
          }
        }
      ],
      '@typescript-eslint/member-ordering': [
        'warn',
        {
          default: {
            order: 'alphabetically'
          }
        }
      ],
      'import-x/no-cycle': ['error', { maxDepth: 1 }]
    }
  }
];
