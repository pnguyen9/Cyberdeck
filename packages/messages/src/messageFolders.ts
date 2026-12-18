/**
 * Where a package's message files and the modules compiled from them live, and their reading and writing; shared by
 * `npm run messages` and the test that checks the committed modules are up to date. Paths are relative to the
 * repository root, so the generated modules name their source the same way on every machine.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { LOCALES } from '@cyberdeck/stage/locales'
import type { Languages, MessageSource } from './compileMessages.ts'
import type { GeneratedModule } from './emitMessages.ts'

/** The language whose file sets the keys, the parameters and the `Messages` type. */
export const sourceLanguage = 'en'

/** English sets the keys; a file may be in any language the applications speak. */
export const languageSetting: Languages = { source: sourceLanguage, spoken: LOCALES }

/** The folder of a package's message files, below the package's folder. */
const messagesFolder = 'messages'

/** The folder the compiler writes for a package, unless it names another. */
export const packageGeneratedFolder = (packageFolder: string): string => `${packageFolder}/src/i18n/generated`

/** Orders modules by file name, code unit by code unit, the order `readGeneratedModules` returns. */
export const byFileName = (first: GeneratedModule, second: GeneratedModule): number =>
    first.fileName < second.fileName ? -1 : first.fileName > second.fileName ? 1 : 0

/** Whether the package in `packageFolder` has message files yet. */
export const hasMessages = (root: string, packageFolder: string): boolean => existsSync(join(root, packageFolder, messagesFolder))

/** The message files of the package in `packageFolder`, in the order of their names. */
export function readMessageSources(root: string, packageFolder: string): MessageSource[] {
    const folder = `${packageFolder}/${messagesFolder}`

    return readdirSync(join(root, folder))
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => {
            const path = `${folder}/${name}`

            return { path, text: readFileSync(join(root, path), 'utf8') }
        })
}

/** The generated files' paths inside `folder`, those in a language's folder included, with `/` separators. */
const generatedFileNames = (folder: string): string[] =>
    existsSync(folder)
        ? readdirSync(folder, { recursive: true, withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1).split(sep).join('/'))
        : []

/** The committed modules in `generatedFolder`, none when there is no such folder. */
export function readGeneratedModules(root: string, generatedFolder: string): GeneratedModule[] {
    const folder = join(root, generatedFolder)

    return generatedFileNames(folder)
        .map((fileName) => ({ fileName, content: readFileSync(join(folder, fileName), 'utf8') }))
        .sort(byFileName)
}

/** Writes `modules` as the whole of `generatedFolder`, removing any module no message file makes any more. */
export function writeGeneratedModules(root: string, generatedFolder: string, modules: readonly GeneratedModule[]): void {
    const folder = join(root, generatedFolder)
    const written = new Set(modules.map((module) => module.fileName))

    for (const fileName of generatedFileNames(folder)) {
        if (!written.has(fileName)) rmSync(join(folder, fileName))
    }

    for (const { fileName, content } of modules) {
        mkdirSync(dirname(join(folder, fileName)), { recursive: true })
        writeFileSync(join(folder, fileName), content)
    }
}
