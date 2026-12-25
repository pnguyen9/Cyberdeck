// Finds the messages no code reads. A message is reached as `messages.group.name`, so its name must be written somewhere
// in the packages' code; a group read by a code computed at run time is listed here, and checked by its own name.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isCodeFile, packagesIn, repositoryRoot, SOURCE_FOLDERS } from './repositoryLayout.mjs'

/** The groups whose messages are picked by a code: a key's name, an operation's symbol. */
const pickedByCode = new Set(['keys', 'keypadSymbols'])
const identifier = /^[A-Za-z_$][\w$]*$/

/** Every word written in the packages' code and the root build files, the compiled messages and the tests left out. */
function wordsInCode(root) {
    const buildFiles = readdirSync(root).filter(isCodeFile).map(name => join(root, name))
    const files = [...buildFiles, ...packagesIn(root).flatMap(({ folder }) => SOURCE_FOLDERS.flatMap(sourceFolder => filesIn(join(folder, sourceFolder))))]

    return new Set(files.flatMap(file => readFileSync(file, 'utf8').match(/[A-Za-z_$][\w$]*/g) ?? []))
}

function filesIn(folder) {
    if (!existsSync(folder)) {
        return []
    }
    return readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && isCodeFile(entry.name))
        .map(entry => join(entry.parentPath, entry.name))
        .filter(path => !path.includes(join('i18n', 'generated')))
}

/** The name code reaches a message by: its own, or its group's when a code picks it (`steps.0`, `tags.fade-out`). */
export function reachedBy(key) {
    const segments = key.split('.')
    const name = segments.at(-1)
    const group = segments.at(-2)

    return group !== undefined && (!identifier.test(name) || pickedByCode.has(group)) ? group : name
}

/** The keys of the messages whose name no code writes, each after its package's folder. */
export function unusedMessages(root = repositoryRoot) {
    const words = wordsInCode(root)

    return packagesIn(root).flatMap(({ folder, folderName }) => messageKeys(folder)
        .filter(key => !words.has(reachedBy(key)))
        .map(key => `${folderName}: ${key}`))
}

function messageKeys(folder) {
    const messageFile = join(folder, 'messages', 'en.json')

    if (!existsSync(messageFile)) {
        return []
    }
    return Object.keys(JSON.parse(readFileSync(messageFile, 'utf8'))).filter(key => !key.startsWith('@'))
}
