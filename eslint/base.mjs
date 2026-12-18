import pluginVue from 'eslint-plugin-vue'
import { vueTsConfigs } from '@vue/eslint-config-typescript'
import { domRestrictions } from './domRestrictions.mjs'

export default [
    {
        ignores: [
            '**/node_modules/**',
            '**/dist/**',
            '**/dist-electron/**',
            '**/dist-file/**',
            'release/**',
            'site/**',
            'coverage/**',
            'checks/output/**',
            // Git worktrees of agent sessions, each a whole copy of the repository.
            '.claude/**',
        ],
    },
    pluginVue.configs['flat/recommended-error'],
    vueTsConfigs.strictTypeChecked,
    {
        rules: {
            'no-eval': 'error',
            'no-restricted-properties': ['error', ...domRestrictions],
            // Property names come from the story format and saved data, where a stage position's `x` is part of the format.
            'id-length': ['error', { min: 2, exceptions: ['_'], properties: 'never' }],
            // `items.forEach(item => add(item))` reads as one call per item.
            '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
        },
    },
]
