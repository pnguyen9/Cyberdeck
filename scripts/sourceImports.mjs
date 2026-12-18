import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { isCodeFile, PACKAGE_SCOPE, packagesIn, SOURCE_FOLDERS } from './repositoryLayout.mjs'

/**
 * Reads the import graph of the packages' source files from disk: every `import`, `import type`, `export … from` and
 * `import()` of a TypeScript or Vue file, resolved to a file of the repository through relative paths and the
 * packages' `exports`. Imports of outside packages are left out.
 */

const SCRIPT_BLOCK = /<script\b[^>]*>([\s\S]*?)<\/script>/g

function sourceFilesIn(folder) {
    if (!fs.existsSync(folder)) return []
    return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(folder, entry.name)

        if (entry.isDirectory()) return sourceFilesIn(entryPath)
        return isCodeFile(entry.name) ? [entryPath] : []
    })
}

function scriptOf(file) {
    const text = fs.readFileSync(file, 'utf8')

    return file.endsWith('.vue') ? [...text.matchAll(SCRIPT_BLOCK)].map(([, script]) => script).join('\n') : text
}

/** The source file a relative specifier names, written with or without its extension, or as its folder's `index.ts`. */
function sourceFileOf(candidate, sourceFiles) {
    const withoutJs = candidate.replace(/\.js$/, '')
    const candidates = [candidate, `${withoutJs}.ts`, `${candidate}.vue`, path.join(candidate, 'index.ts')]

    return candidates.find((option) => sourceFiles.has(option))
}

/** The entry files each `@cyberdeck/…` specifier names, from the packages' `exports`. */
function packageEntries(packages) {
    const entries = new Map()

    for (const { folder, manifest } of packages) {
        for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
            const specifier = subpath === '.' ? manifest.name : `${manifest.name}/${subpath.slice(2)}`

            entries.set(specifier, path.join(folder, target))
        }
    }

    return entries
}

/** The graph of every package's source files, keyed by paths relative to the repository root with `/` separators. */
export function readImportGraph(repositoryRoot) {
    const packages = packagesIn(repositoryRoot)
    const entries = packageEntries(packages)
    const files = sourceRootsIn(packages).flatMap((sourceRoot) => sourceFilesIn(path.join(repositoryRoot, sourceRoot)))
    const sourceFiles = new Set(files)
    const relative = (file) => path.relative(repositoryRoot, file).split(path.sep).join('/')
    const resolve = (specifier, importer) => {
        if (specifier.startsWith('.')) return sourceFileOf(path.resolve(path.dirname(importer), specifier), sourceFiles)
        return specifier.startsWith(PACKAGE_SCOPE) ? entries.get(specifier) : undefined
    }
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
    return sourceRootsIn(packagesIn(repositoryRoot))
}

function sourceRootsIn(packages) {
    return packages.flatMap(({ folderName }) => SOURCE_FOLDERS.map((folder) => `packages/${folderName}/${folder}`))
}
