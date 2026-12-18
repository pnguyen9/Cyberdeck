import { vueTsConfigs } from '@vue/eslint-config-typescript'

export default [
    {
        // The build scripts and browser checks are plain JavaScript run by Node, outside every tsconfig.
        files: ['**/*.js', '**/*.mjs'],
        extends: [vueTsConfigs.disableTypeChecked],
        rules: {
            // The checks drive the page they test from inside it, where DOM lookups are how they read it.
            'no-restricted-properties': 'off',
        },
    },
]
