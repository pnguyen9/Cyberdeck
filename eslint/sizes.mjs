// Size guards, set just above the largest file and function each covers. A file or function that hits one is split;
// the limit is never raised.
export default [
    {
        // Every application, Electron, shared, build and script file.
        files: ['**/*.ts', '**/*.vue', '**/*.js', '**/*.mjs'],
        rules: {
            'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
            'max-lines-per-function': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
            complexity: ['error', 30],
        },
    },
    {
        // Tests and browser checks read as one scenario after another, so their files run longer. A `describe` covers
        // one behaviour and a check's body calls its named steps: one that grows past the limit is split into focused
        // groups or steps. The largest left is a table of cases for one rule.
        files: ['packages/*/tests/**', 'checks/**'],
        rules: {
            'max-lines': ['error', { max: 650, skipBlankLines: true, skipComments: true }],
            'max-lines-per-function': ['error', { max: 160, skipBlankLines: true, skipComments: true }],
            complexity: ['error', 25],
        },
    },
    {
        // The modules `npm run messages` compiles hold a package's every message, one per line, however many.
        files: ['packages/**/i18n/generated/**', 'packages/messages/guide/**'],
        rules: { 'max-lines': 'off' },
    },
]
