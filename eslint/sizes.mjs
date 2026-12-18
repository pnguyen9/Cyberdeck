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
        // Tests and browser checks read as one scenario after another, so their files run longer; a `describe` or a
        // check's body only groups those scenarios, so function length is not measured there.
        files: ['packages/*/tests/**', 'checks/**'],
        rules: {
            'max-lines': ['error', { max: 650, skipBlankLines: true, skipComments: true }],
            'max-lines-per-function': 'off',
            complexity: ['error', 25],
        },
    },
]
