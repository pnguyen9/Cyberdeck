import { repositoryRoot } from '../scripts/repositoryLayout.mjs'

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
    'packages/messages/tsconfig.json',
]

export default [
    {
        // Last, so it replaces the project service the Vue config sets, which would only find each file's nearest tsconfig.json.
        files: ['**/*.ts', '**/*.vue'],
        languageOptions: {
            parserOptions: { projectService: false, project: typeScriptProjects, tsconfigRootDir: repositoryRoot },
        },
    },
]
