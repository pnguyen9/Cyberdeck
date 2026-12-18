import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { byFileName, hasMessages, readGeneratedModules } from '../src/messageFolders'
import { compiledFolders, compilePackage, generatedFolderOf } from '../src/messagePackages'

const repositoryRoot = path.resolve(import.meta.dirname, '../../..')

/** Every folder holding a `messages/` folder of words: each package's, and the guide's. */
const foldersWithMessages = (): string[] => [
    ...readdirSync(path.join(repositoryRoot, 'packages')).map((name) => `packages/${name}`),
    'docs/guide',
].filter((folder) => hasMessages(repositoryRoot, folder))

describe('the generated messages', () => {
    it.each(compiledFolders.map((messagePackage) => [messagePackage.folder, messagePackage] as const))(
        'of %s are what its messages/*.json compile to; run `npm run messages` after changing a message file',
        (_folder, messagePackage) => {
            const compiled = compilePackage(repositoryRoot, messagePackage) ?? { ok: true, value: [] }

            expect(compiled.ok ? [] : compiled.problems).toEqual([])
            const expected = compiled.ok ? compiled.value : []

            expect(readGeneratedModules(repositoryRoot, generatedFolderOf(messagePackage))).toEqual([...expected].sort(byFileName))
        },
    )
})

describe('the list of message folders', () => {
    it('names every folder with a messages/ folder, so `npm run messages` compiles it: add a new one to messagePackages.ts', () => {
        const listed = compiledFolders.map((messagePackage) => messagePackage.folder)

        expect(existsSync(path.join(repositoryRoot, 'docs/guide/messages'))).toBe(true)
        expect(foldersWithMessages().filter((folder) => !listed.includes(folder))).toEqual([])
    })
})
