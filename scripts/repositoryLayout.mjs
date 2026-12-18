import fs from 'node:fs'
import path from 'node:path'

/** Where the repository's packages and their code sit, for the lint configuration and the import graph alike. */

/** The folder that holds `eslint.config.mjs`, where `files` patterns and tsconfig paths start. */
export const repositoryRoot = path.resolve(import.meta.dirname, '..')

/** The folders of a package that hold code the applications run; tests and build configuration stay out. */
export const SOURCE_FOLDERS = ['src', 'electron', 'shared']

/** The scope of the workspace's own packages. */
export const PACKAGE_SCOPE = '@cyberdeck/'

/** Whether a file, by its name, holds code: TypeScript or a Vue component. */
export const isCodeFile = (fileName) => /\.(?:ts|vue)$/.test(fileName)

/** Every folder under `packages/` that has a manifest, with the manifest read. */
export function packagesIn(root) {
    const packagesFolder = path.join(root, 'packages')

    return fs.readdirSync(packagesFolder).flatMap((folderName) => {
        const folder = path.join(packagesFolder, folderName)
        const manifestPath = path.join(folder, 'package.json')

        return fs.existsSync(manifestPath) ? [{ folderName, folder, manifest: JSON.parse(fs.readFileSync(manifestPath, 'utf8')) }] : []
    })
}
