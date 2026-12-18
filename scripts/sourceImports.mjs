import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

/**
 * Reads the import graph of the packages' source files from disk: every `import`, `import type`, `export … from` and
 * `import()` of a TypeScript or Vue file, resolved to a file of the repository through relative paths and the
 * packages' `exports`. Imports of outside packages are left out.
 */

/** The folders of a package that hold code the applications run; tests and build configuration stay out. */
export const SOURCE_FOLDERS = ['src', 'electron', 'shared']

const SCRIPT_BLOCK = /<script\b[^>]*>([\s\S]*?)<\/script>/g
const PACKAGE_SCOPE = '@cyberdeck/'

function sourceFilesIn(folder) {
    if (!fs.existsSync(folder)) return []
    return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(folder, entry.name)

        if (entry.isDirectory()) return sourceFilesIn(entryPath)
        return /\.(?:ts|vue)$/.test(entry.name) ? [entryPath] : []
    })
}

function scriptOf(file) {
    const text = fs.readFileSync(file, 'utf8')

    return file.endsWith('.vue') ? [...text.matchAll(SCRIPT_BLOCK)].map(([, script]) => script).join('\n') : text
}

function existingFile(candidate) {
    const withoutJs = candidate.replace(/\.js$/, '')
    const candidates = [candidate, `${withoutJs}.ts`, `${candidate}.ts`, `${candidate}.vue`, path.join(candidate, 'index.ts')]

    return candidates.find((option) => fs.statSync(option, { throwIfNoEntry: false })?.isFile() === true)
}

/** The entry files each `@cyberdeck/…` specifier names, from the packages' `exports`. */
function packageEntries(repositoryRoot) {
    const entries = new Map()
    const packagesFolder = path.join(repositoryRoot, 'packages')

    for (const packageName of fs.readdirSync(packagesFolder)) {
        const manifestPath = path.join(packagesFolder, packageName, 'package.json')

        if (!fs.existsSync(manifestPath)) continue

        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))

        for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
            const specifier = subpath === '.' ? manifest.name : `${manifest.name}/${subpath.slice(2)}`

            entries.set(specifier, path.join(packagesFolder, packageName, target))
        }
    }

    return entries
}

/** The graph of every package's source files, keyed by paths relative to the repository root with `/` separators. */
export function readImportGraph(repositoryRoot) {
    const entries = packageEntries(repositoryRoot)
    const packagesFolder = path.join(repositoryRoot, 'packages')
    const relative = (file) => path.relative(repositoryRoot, file).split(path.sep).join('/')
    const resolve = (specifier, importer) => {
        if (specifier.startsWith('.')) return existingFile(path.resolve(path.dirname(importer), specifier))
        return specifier.startsWith(PACKAGE_SCOPE) ? entries.get(specifier) : undefined
    }
    const files = fs.readdirSync(packagesFolder)
        .flatMap((packageName) => SOURCE_FOLDERS.flatMap((folder) => sourceFilesIn(path.join(packagesFolder, packageName, folder))))
    const graph = new Map()

    for (const file of files) {
        const { importedFiles } = ts.preProcessFile(scriptOf(file), true, true)
        const resolved = importedFiles.map((imported) => resolve(imported.fileName, file)).filter((target) => target !== undefined)

        graph.set(relative(file), new Set(resolved.map(relative)))
    }

    return graph
}

/** The folders whose loose files are each a node of their own in the folder graph: every package's source folders. */
export function sourceRootsOf(repositoryRoot) {
    return fs.readdirSync(path.join(repositoryRoot, 'packages')).flatMap((packageName) => SOURCE_FOLDERS.map((folder) => `packages/${packageName}/${folder}`))
}
