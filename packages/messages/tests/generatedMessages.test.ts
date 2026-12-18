import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { byFileName, readGeneratedModules } from '../src/messageFolders'
import { compiledFolders, compilePackage, generatedFolderOf } from '../src/messagePackages'

const repositoryRoot = path.resolve(import.meta.dirname, '../../..')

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
