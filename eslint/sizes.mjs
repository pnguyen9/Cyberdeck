export default [
    {
        // Size guards, warnings until the closing audit splits what exceeds them; then they become errors set just above the largest.
        files: ['packages/*/src/**/*.ts', 'packages/*/src/**/*.vue', 'packages/*/electron/**/*.ts', 'packages/*/shared/**/*.ts'],
        rules: {
            'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],
            'max-lines-per-function': ['warn', { max: 250, skipBlankLines: true, skipComments: true }],
            complexity: ['warn', 30],
        },
    },
]
