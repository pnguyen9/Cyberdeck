import path from 'node:path'

// The folder that holds `eslint.config.mjs`, where `files` patterns and tsconfig paths start.
export const repositoryRoot = path.resolve(import.meta.dirname, '..')
