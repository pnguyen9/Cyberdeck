export default [
    {
        // The shared test helpers stay out of the applications' builds.
        files: ['packages/*/src/**'],
        rules: {
            'no-restricted-imports': ['error', { paths: [{ name: '@cyberdeck/stage/testing', message: 'Test helpers are for tests only.' }] }],
        },
    },
]
