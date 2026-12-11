import pluginVue from 'eslint-plugin-vue'
import stylistic from '@stylistic/eslint-plugin'
import { configureVueProject, defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'

// Every TypeScript project in the repository: the type-aware rules read each file through the one that includes it.
const typeScriptProjects = [
    'packages/core/tsconfig.json',
    'packages/stage/tsconfig.json',
    'packages/cyberdeck/tsconfig.json',
    'packages/cyberdeck/tsconfig.electron.json',
    'packages/cyberdeck/tsconfig.desktop-tests.json',
    'packages/datajack/tsconfig.json',
    'packages/datajack/tsconfig.electron.json',
    'packages/datajack/tsconfig.desktop-tests.json',
    'packages/desktop/tsconfig.json',
]

// Rendering goes through reactive state and templates, never raw HTML or DOM lookups.
const domMessage = 'Render through Vue templates; a template ref covers focus, measuring and scrolling.'
const domRestriction = (property) => ({ property, message: domMessage })
const restrictedProperties = [
    { object: 'document', ...domRestriction('write') },
    ...[
        'innerHTML',
        'outerHTML',
        'insertAdjacentHTML',
        'querySelector',
        'querySelectorAll',
        'getElementById',
        'getElementsByClassName',
        'getElementsByTagName',
    ].map(domRestriction),
]

// The clock and the timers are outside inputs: core takes them as parameters, so its results are repeatable.
const coreClockMessage = 'core is pure; take the time or the scheduler as a parameter.'
const coreChanceMessage = 'core is pure; take the seed or a seed source as a parameter.'
const coreTimers = ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'queueMicrotask']

// The Vue files without a TypeScript script go without the type-aware rules. They are found from the root, where
// `files` patterns start, so that ESLint run from a package's folder skips those rules on them too.
configureVueProject({ rootDir: import.meta.dirname })

export default defineConfigWithVueTs(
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
        ],
    },
    pluginVue.configs['flat/recommended-error'],
    vueTsConfigs.strictTypeChecked,
    {
        rules: {
            'no-eval': 'error',
            'no-restricted-properties': ['error', ...restrictedProperties],
            // Property names come from the story format and saved data, where a stage position's `x` is part of the format.
            'id-length': ['error', { min: 2, exceptions: ['_'], properties: 'never' }],
            // A line holding nothing but a string is prose or story text, which stays whole on its own line.
            'max-len': ['error', { code: 160, ignoreUrls: true, ignorePattern: '^\\s*([\'"`]).*\\1,?$' }],
            // Moving an element's content onto its own lines adds spaces around it, which show where white space is kept.
            'vue/singleline-html-element-content-newline': 'off',
            'vue/multiline-html-element-content-newline': 'off',
            // `items.forEach(item => add(item))` reads as one call per item.
            '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
        },
    },
    {
        plugins: { '@stylistic': stylistic },
        rules: {
            '@stylistic/indent': ['error', 4, { SwitchCase: 1 }],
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
        // The build scripts and browser checks are plain JavaScript run by Node, outside every tsconfig.
        files: ['**/*.js', '**/*.mjs'],
        extends: [vueTsConfigs.disableTypeChecked],
        rules: {
            // The checks drive the page they test from inside it, where DOM lookups are how they read it.
            'no-restricted-properties': 'off',
        },
    },
    {
        // Message files hold whole sentences, one per line, however long.
        files: ['packages/*/src/i18n/**', 'packages/cyberdeck/src/importing/problemMessages.ts'],
        rules: { 'max-len': 'off' },
    },
    {
        files: ['packages/core/src/**'],
        rules: {
            'no-restricted-globals': ['error', ...coreTimers.map((name) => ({ name, message: coreClockMessage }))],
            'no-restricted-properties': [
                'error',
                ...restrictedProperties,
                { object: 'Date', property: 'now', message: coreClockMessage },
                { object: 'Math', property: 'random', message: coreChanceMessage },
            ],
            'no-restricted-syntax': ['error', { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: coreClockMessage }],
        },
    },
    {
        // The shared test helpers stay out of the applications' builds.
        files: ['packages/*/src/**'],
        rules: {
            'no-restricted-imports': ['error', { paths: [{ name: '@cyberdeck/stage/testing', message: 'Test helpers are for tests only.' }] }],
        },
    },
    {
        // Size guards, warnings until the closing audit splits what exceeds them; then they become errors set just above the largest.
        files: ['packages/*/src/**/*.ts', 'packages/*/src/**/*.vue', 'packages/*/electron/**/*.ts', 'packages/*/shared/**/*.ts'],
        rules: {
            'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],
            'max-lines-per-function': ['warn', { max: 250, skipBlankLines: true, skipComments: true }],
            complexity: ['warn', 30],
        },
    },
    {
        // Last, so it replaces the project service the Vue config sets, which would only find each file's nearest tsconfig.json.
        files: ['**/*.ts', '**/*.vue'],
        languageOptions: {
            parserOptions: { projectService: false, project: typeScriptProjects, tsconfigRootDir: import.meta.dirname },
        },
    },
)
