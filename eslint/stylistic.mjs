import stylistic from '@stylistic/eslint-plugin'

export default [
    {
        plugins: { '@stylistic': stylistic },
        rules: {
            // A line holding nothing but a string is prose or story text, which stays whole on its own line.
            'max-len': ['error', { code: 160, ignoreUrls: true, ignorePattern: '^\\s*([\'"`]).*\\1,?$' }],
            '@stylistic/indent': ['error', 4, { SwitchCase: 1 }],
            // A line that continues an expression after a binary operator, or a union's next member, sits one level deeper than its first.
            '@stylistic/indent-binary-ops': ['error', 4],
            'vue/html-indent': ['error', 4],
            // Parameters or arguments broken over lines go one per line, the parentheses on lines of their own.
            '@stylistic/function-paren-newline': ['error', 'multiline-arguments'],
            '@stylistic/function-call-argument-newline': ['error', 'consistent'],
            // A blank line sets apart each statement that opens a block, and the declarations before the logic that uses them.
            '@stylistic/padding-line-between-statements': [
                'error',
                { blankLine: 'always', prev: '*', next: ['if', 'for', 'while', 'do', 'switch', 'try', 'block'] },
                { blankLine: 'always', prev: ['const', 'let', 'var'], next: '*' },
                { blankLine: 'any', prev: ['const', 'let', 'var'], next: ['const', 'let', 'var'] },
            ],
        },
    },
    {
        // A Vue file's script is indented by the Vue rule, which knows where the <script> block starts.
        files: ['**/*.vue'],
        rules: {
            '@stylistic/indent': 'off',
            'vue/script-indent': ['error', 4, { switchCase: 1 }],
        },
    },
    {
        // Message files hold whole sentences, one per line, however long, and so do the modules compiled from them.
        files: ['packages/*/src/i18n/**', 'packages/**/i18n/generated/**', 'packages/messages/guide/**'],
        rules: { 'max-len': 'off' },
    },
]
