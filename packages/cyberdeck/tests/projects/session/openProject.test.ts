import {
    countingEnvironment,
    flattenStoredNodes,
    moveNodes,
    nodeIdsIn,
    withNodeIds,
    type IdChanges,
    previewImport,
    previewNodeEdit,
    readGameArchive,
    readProjectBackup,
    removeNodes,
    required,
    writeZip,
    StoryRuntime,
    type ChapterDocument,
} from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import {
    createNewProject,
    createProjectFromGame,
    freshCopyName,
    listProjects,
    OpenProject,
    restoreBackup,
} from '../../../src/projects/session/openProject'
import { errorText } from '../../../src/projects/session/authorError'
import { memoryProjectStore } from '../../../src/platform/memoryProjectStore'
import { storyWords } from '../../../src/i18n/storyWords'

const CHAPTER_START = { containerId: null, index: 0 }

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const NOW = '2026-10-26T12:00:00.000Z'

async function projectWith(text: string) {
    const memory = memoryProjectStore()
    const environment = countingEnvironment({ date: NOW })
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)
    const preview = previewImport(text, open.project, layout)

    expect(preview.problems).toEqual([])
    await open.importText(preview, { type: 'newChapters' }, 'letter.txt')
    return { ...memory, open, environment }
}

const file = (name: string, mediaType: string, byte: number) => ({ name, mediaType, bytes: new Uint8Array([byte]) })
const pageTexts = (chapter: ChapterDocument | undefined) =>
    flattenStoredNodes(chapter?.nodes ?? []).flatMap(node => node.type === 'page' ? [node.text] : [])

describe('projects', () => {
    it('keep what was imported, as found when opened again', async () => {
        const { store, open, environment } = await projectWith('# One\nHello.\n# Two\nGoodbye.')

        const reopened = await OpenProject.open(store, open.project.id, environment)

        expect(reopened.project).toEqual(open.project)
        expect(reopened.chapters.map(chapter => chapter.title)).toEqual(['One', 'Two'])
        expect(reopened.chapters[0]?.importedFrom?.fileName).toBe('letter.txt')
        expect((await listProjects(store)).map(project => project.name)).toEqual(['The Letter'])
    })

    it('take a new name trimmed, and refuse an empty one in the author\'s language', async () => {
        const { open } = await projectWith('Hello.')

        await open.rename('  The Answer  ')
        expect(open.project.name).toBe('The Answer')

        const refusal: unknown = await open.rename('   ').catch((error: unknown) => error)

        expect(errorText(refusal, 'fr')).toBe('Un projet a besoin d’un nom')
        expect(open.project.name).toBe('The Answer')
    })

    it('preview from a chapter', async () => {
        const { open } = await projectWith('# One\nHello.\n# Two\nGoodbye.')
        const runtime = new StoryRuntime(await open.playable(required(open.chapters[1]).id))

        runtime.start(0)
        expect(runtime.snapshot.step.type === 'page' && runtime.snapshot.step.page.text).toBe('Goodbye.')
    })
})

describe('projects and their files', () => {
    it('give files to the entries named like them, deleting the files they replace', async () => {
        const { open, assets } = await projectWith('[bg: street] [music: calm]\n[enter: marie]\nHello.')

        const matches = await open.addFiles([
            file('street.png', 'image/png', 1),
            file('marie.png', 'image/png', 2),
            file('notes.png', 'image/png', 3),
            file('script.js', 'text/javascript', 4),
        ])
        const [street] = open.project.backgrounds
        const [marie] = open.project.characters

        expect(matches).toEqual([
            { fileName: 'street.png', target: { type: 'background', backgroundId: street?.id } },
            { fileName: 'marie.png', target: { type: 'expression', characterId: marie?.id, expressionId: marie?.expressions[0]?.id } },
            { fileName: 'notes.png', target: null, unused: 'noEntry' },
            { fileName: 'script.js', target: null, unused: 'unknownKind' },
        ])
        expect(assets.size).toBe(2)

        await open.addFiles([file('Street.webp', 'image/webp', 5)])
        expect(assets.size).toBe(2)
        expect(open.project.assets.map(asset => asset.fileName).sort()).toEqual(['Street.webp', 'marie.png'])
    })

    it('know a file by its extension whatever type the system gives it, and say why one goes nowhere', async () => {
        const { open } = await projectWith('# One\n[music: calm]\n[sound: door]\n[bg: street]\nHello.')
        const matches = await open.addFiles([
            file('calm.ogg', 'application/ogg', 1),
            file('door.ogg', '', 2),
            file('Street.PNG', 'image/x-png', 3),
            file('rain.ogg', 'audio/x-vorbis+ogg', 4),
            file('notes.txt', 'text/plain', 5),
        ])

        expect(matches.map(match => [match.fileName, match.target === null ? match.unused : match.target.type])).toEqual([
            ['calm.ogg', 'music'],
            ['door.ogg', 'sound'],
            ['Street.PNG', 'background'],
            ['rain.ogg', 'noEntry'],
            ['notes.txt', 'unknownKind'],
        ])
        expect(open.project.assets.find(asset => asset.fileName === 'calm.ogg')?.mediaType).toBe('audio/ogg')
    })

    it('take a zip of files as the files it holds, leaving out what systems add beside them', async () => {
        const { open } = await projectWith('# One\n[music: calm]\n[bg: street]\nHello.')
        const zip = await writeZip([
            { path: 'assets/calm.ogg', bytes: new Uint8Array([1]), compress: true },
            { path: 'assets/street.png', bytes: new Uint8Array([2]), compress: true },
            { path: '__MACOSX/assets/._calm.ogg', bytes: new Uint8Array([3]), compress: true },
            { path: 'assets/.DS_Store', bytes: new Uint8Array([4]), compress: true },
        ], new Date('2026-11-06T10:00:00Z'))
        const matches = await open.addFiles([{ name: 'assets.zip', mediaType: 'application/zip', bytes: zip }])

        expect(matches.map(match => [match.fileName, match.target?.type])).toEqual([['calm.ogg', 'music'], ['street.png', 'background']])
        await expect(open.addFiles([file('broken.zip', 'application/zip', 9)])).rejects.toThrow()
    })

    it('take a cover, and delete its file when it is removed', async () => {
        const { open, assets } = await projectWith('Hello.')

        await open.setCover(file('cover.png', 'image/png', 9))
        expect(open.project.details.coverAssetId).not.toBeNull()
        expect(assets.size).toBe(1)

        await open.setCover(null)
        expect(open.project.details.coverAssetId).toBeNull()
        expect(assets.size).toBe(0)
        await expect(open.setCover(file('cover.mp3', 'audio/mpeg', 1))).rejects.toThrow('a cover must be')
    })
})

describe('projects and their chapters', () => {
    it('rename, move and remove chapters, deleting the documents of removed ones', async () => {
        const { open, chapters } = await projectWith('# One\nHello.\n# Two\nGoodbye.\n# Three\nAgain.')
        const [one, two, three] = open.chapters

        await open.renameChapter(required(one).id, 'Prologue')
        await open.moveChapter(required(three).id, 0)
        await open.removeChapter(required(two).id)

        expect(open.chapters.map(chapter => chapter.title)).toEqual(['Three', 'Prologue'])
        expect(chapters.size).toBe(2)
    })

    it('apply a condition to a whole route as one change, undone at once', async () => {
        const { open } = await projectWith('# One\n[choice: Route]\n> Marie = Marie\n> Jules = Jules\n# Two\nA.\n# Three\nB.')
        const [, two, three] = open.chapters
        const condition = {
            type: 'is' as const,
            decisionId: required(open.project.decisions[0]).id,
            valueId: required(required(open.project.decisions[0]).values[0]).id,
            negated: false,
        }

        await open.setChapterConditions([required(two).id, required(three).id], condition)
        expect(open.chapters.map(chapter => chapter.condition !== undefined)).toEqual([false, true, true])
        await open.undo()
        expect(open.chapters.map(chapter => chapter.condition !== undefined)).toEqual([false, false, false])
    })

    it('add a chapter where it is asked', async () => {
        const { open } = await projectWith('# One\nA.\n# Two\nB.\n# Three\nC.')

        await open.addEmptyDocument('chapter', 'New', 1)
        expect(open.chapters.map(chapter => chapter.title)).toEqual(['One', 'New', 'Two', 'Three'])
    })

    it('forget the undo that would bring back a name removed with its file', async () => {
        const { open, assets } = await projectWith('# One\nA.\n# Two\n[bg: street]\nB.')

        await open.addFiles([file('street.png', 'image/png', 1)])
        await open.removeChapter(required(open.chapters[1]).id)
        expect(open.unusedNamesKept.map(name => name.name)).toEqual(['street'])
        await open.removeUnusedName(required(open.unusedNamesKept[0]))
        expect([assets.size, open.canUndo]).toEqual([0, false])
    })

    it('put a removed chapter back where it stood with undo', async () => {
        const { open, chapters } = await projectWith('# One\nHello.\n# Two\nGoodbye.\n# Three\nAgain.')
        const two = required(open.chapters[1])

        await open.removeChapter(two.id)
        expect(await open.undo()).toBe(two.id)

        expect(open.chapters.map(chapter => chapter.title)).toEqual(['One', 'Two', 'Three'])
        expect(required(open.chapters[1]).nodes).toEqual(two.nodes)
        expect(chapters.size).toBe(3)
        expect(open.canUndo).toBe(false)
    })

    it('append imported pages to a chapter', async () => {
        const { open } = await projectWith('# One\nHello.')
        const preview = previewImport('[import: pages]\nGoodbye.', open.project, layout)

        await open.importText(preview, { type: 'endOfChapter', chapterId: required(open.chapters[0]).id }, null)
        expect(open.chapters.map(pageTexts)).toEqual([['Hello.', 'Goodbye.']])
    })
})

describe('projects in several languages', () => {
    it('show, import and edit the story in another language, leaving the first as it is', async () => {
        const { open } = await projectWith('# One\n[bg: street]\nHello.\n# Two\nGoodbye.')

        await open.showLanguage('fr')
        expect([open.project.languages, open.chapters.map(chapter => [chapter.title, chapter.hollow === true])]).toEqual([
            ['en', 'fr'],
            [
                ['One', true],
                ['Two', true],
            ],
        ])

        const preview = previewImport('[import: story fr]\n# Un\n[bg: rue]\nBonjour.', open.project, layout, {
            language: 'fr',
            places: { documents: open.documents, words: storyWords.en },
            scenes: open.scenes,
        })

        await open.importText(preview, { type: 'newChapters' }, 'un.txt')
        expect(open.chapters.map(chapter => [chapter.title, chapter.hollow === true])).toEqual([['Un', false], ['Two', true]])
        expect(open.project.backgrounds.map(background => background.name)).toEqual(['street', 'rue'])

        const page = required(flattenStoredNodes(required(open.chapters[0]).nodes).find(node => node.type === 'page'))
        const target = { type: 'replace' as const, nodeId: page.id }

        await open.editNodes(
            required(open.chapters[0]).id,
            previewNodeEdit('Salut.', open.project, open.documents, required(open.chapters[0]).id, target, layout, storyWords.en),
            target,
        )
        expect(pageTexts(open.chapters[0])).toEqual(['Salut.'])
        // A background only the French text named: gone from the text, kept while an undo could bring it back.
        expect(open.project.backgrounds.map(background => background.name)).toEqual(['street', 'rue'])
        await open.undo()
        expect(pageTexts(open.chapters[0])).toEqual(['Bonjour.'])

        await open.showLanguage('en')
        expect([required(open.chapters[0]).title, pageTexts(open.chapters[0])]).toEqual(['One', ['Hello.']])
        const backup = await readProjectBackup(await open.backup(new Date('2026-11-05T10:00:00Z')))

        expect(backup.chapters.find(chapter => chapter.id === required(open.chapters[0]).id)?.translations?.fr?.title).toBe('Un')
    })

    it('keep a chapter hollow in a language when it is only renamed or given a condition, and act in the language shown', async () => {
        const { open } = await projectWith('# One\n[decision: Brave = Yes | No]\nHello.')

        await open.showLanguage('fr')
        const chapterId = required(open.chapters[0]).id

        await open.renameChapter(chapterId, 'Un')
        await open.setChapterConditions([chapterId], undefined)
        expect([required(open.chapters[0]).title, required(open.chapters[0]).hollow]).toEqual(['Un', true])

        const preview = previewImport('# Un\n[decision: Brave = Yes | No]\nBonjour.', open.project, layout, {
            language: 'fr',
            places: { documents: open.documents, words: storyWords.en, replacing: { documentId: chapterId } },
            scenes: open.scenes,
        })

        await open.importText(preview, { type: 'replaceChapter', chapterId }, null)
        const definition = required(flattenStoredNodes(required(open.chapters[0]).nodes).find(node => node.type === 'definition'))

        await open.moveToDefinitions(chapterId, definition.id)
        expect(flattenStoredNodes(required(open.chapters[0]).nodes).map(node => node.type)).toEqual(['page'])
        await open.showLanguage('en')
        expect(flattenStoredNodes(required(open.chapters[0]).nodes).map(node => node.type)).toEqual(['definition', 'page'])
    })

    it('take out a language added by mistake, and set right the language of a story of one', async () => {
        const { open } = await projectWith('# One\nHello.')

        await open.changeLanguage('fr')
        expect([open.project.locale, open.project.languages, open.language]).toEqual(['fr', ['fr'], 'fr'])
        await open.showLanguage('es')
        await open.renameChapter(required(open.chapters[0]).id, 'Uno')
        await open.removeLanguage('es')
        expect([open.project.languages, open.language, open.everyText.length]).toEqual([['fr'], 'fr', 1])
    })

    it('give a translation imported the identifiers of the first language\'s nodes, and those imported before on opening', async () => {
        const { store, open, environment } = await projectWith('# One\n[choice: Answer]\n> Yes = Yes\n> No = No\nHello.')
        const preview = previewImport('[import: story fr]\n# Un\n[choice: Answer]\n> Oui = Yes\n> Non = No\nBonjour.', open.project, layout, {
            language: 'fr',
            places: { documents: open.documents, words: storyWords.en },
            scenes: open.scenes,
        })

        await open.importText(preview, { type: 'newChapters' }, 'un.txt')
        const stored = required((await store.readChapters(open.project.id) as ChapterDocument[])[0])
        const english = nodeIdsIn(stored.nodes)

        expect(nodeIdsIn(required(stored.translations?.fr).nodes)).toEqual(english)

        // As a translation imported before the languages shared their identifiers was kept: under its own.
        const own = (id: string) => `own-${id}`
        const french = required(stored.translations?.fr)
        const legacy = { ...stored, translations: { fr: { ...french, nodes: withNodeIds(french.nodes, new Map(english.map(id => [id, own(id)]))) } } }

        await store.writeChapter(open.project.id, legacy)
        const told: IdChanges[] = []
        const reopened = await OpenProject.open(store, open.project.id, environment, changes => Promise.resolve(void told.push(changes)))

        expect(told.map(changes => [...changes])).toEqual([english.map(id => [own(id), id])])
        await reopened.showLanguage('fr')
        expect(nodeIdsIn(required(reopened.chapters[0]).nodes)).toEqual(english)
        expect(nodeIdsIn(required((await store.readChapters(open.project.id) as ChapterDocument[])[0]?.translations?.fr).nodes)).toEqual(english)
    })
})

describe('projects exported and backed up', () => {
    it('export the game players download, with the files it uses', async () => {
        const { open } = await projectWith('# One\n[bg: street]\nHello.\n# Two\nGoodbye.')

        await open.addFiles([file('street.png', 'image/png', 1)])
        await open.updateDetails({ description: 'A letter.' })

        const archive = await readGameArchive(await open.exportGame('1.0', [required(open.chapters[0]).id], new Date(NOW)))

        expect(archive.manifest.project.details.description).toBe('A letter.')
        expect(archive.manifest.chapters.map(chapter => chapter.included)).toEqual([true, false])
        expect(archive.assetFiles.get('assets/backgrounds/street.png')).toEqual(new Uint8Array([1]))
    })

    it('back up and restore the whole project, replacing the one of the same identifier', async () => {
        const { open } = await projectWith('# One\n[bg: street]\nHello.')

        await open.addFiles([file('street.png', 'image/png', 1)])
        const backup = await open.backup(new Date(NOW))

        const elsewhere = memoryProjectStore()
        const { project: restored, fromGame } = await restoreBackup(elsewhere.store, backup)

        expect(fromGame).toBe(false)
        await restoreBackup(elsewhere.store, backup)

        const reopened = await OpenProject.open(elsewhere.store, restored.id, countingEnvironment({ date: NOW }))

        expect(reopened.project).toEqual(open.project)
        expect(reopened.chapters).toEqual(open.chapters)
        expect(await elsewhere.store.readAsset(restored.id, required(open.project.assets[0]).id)).toEqual(new Uint8Array([1]))
        expect((await listProjects(elsewhere.store))).toHaveLength(1)
    })

    it('makes a project again from a game exported, under the same identifier, saying which chapters it left out', async () => {
        const { open } = await projectWith('# One\nHello.\n# Two\nGoodbye.')
        const game = await open.exportGame('1.0', [required(open.project.chapterOrder[1])], new Date(NOW))

        const elsewhere = memoryProjectStore()
        const restored = await restoreBackup(elsewhere.store, game)

        expect([restored.fromGame, restored.chaptersLeftOut, restored.project.id]).toEqual([true, 1, open.project.id])
        const reopened = await OpenProject.open(elsewhere.store, open.project.id, countingEnvironment({ date: NOW }))

        expect(reopened.chapters.map(chapter => chapter.title)).toEqual(['Two'])
    })
})

describe('projects edited in the storyboard and as text', () => {
    it('store storyboard changes and undo them, latest first', async () => {
        const { store, open, environment } = await projectWith('# One\nA.\nB.\nC.')
        const chapter = () => required(open.chapters[0])
        const pageId = (text: string) =>
            required(flattenStoredNodes(chapter().nodes).find(node => node.type === 'page' && node.text === text)).id

        await open.replaceChapter(moveNodes(chapter(), [pageId('C.')], CHAPTER_START, NOW))
        await open.replaceChapter(removeNodes(chapter(), [pageId('A.')], NOW))
        expect(pageTexts(chapter())).toEqual(['C.', 'B.'])
        expect(pageTexts((await OpenProject.open(store, open.project.id, environment)).chapters[0])).toEqual(['C.', 'B.'])

        expect(await open.undo()).toBe(chapter().id)
        expect(pageTexts(chapter())).toEqual(['C.', 'A.', 'B.'])
        await open.undo()
        expect(pageTexts(chapter())).toEqual(['A.', 'B.', 'C.'])
        expect(open.canUndo).toBe(false)
        expect(await open.undo()).toBeNull()
    })

    it('forget the names the text no longer uses, once no undo can bring them back, and offer those with a file', async () => {
        const { open } = await projectWith('# One\n[music: calm] [bg: street]\nA.\n[choice: Answer]\n> Yes\n> No\nB.')

        await open.addFiles([file('street.png', 'image/png', 1)])
        const chapter = () => required(open.chapters[0])
        const page = required(flattenStoredNodes(chapter().nodes).find(node => node.type === 'page' && node.text === 'A.'))
        const choice = required(flattenStoredNodes(chapter().nodes).find(node => node.type === 'choice'))
        const pageTarget = { type: 'replace' as const, nodeId: page.id }

        await open.editNodes(
            chapter().id,
            previewNodeEdit('[music: loud]\nA.', open.project, open.chapters, chapter().id, pageTarget, layout, storyWords.en),
            pageTarget,
        )
        const choiceTarget = { type: 'replace' as const, nodeId: choice.id }

        await open.editNodes(
            chapter().id,
            previewNodeEdit(
                '[choice: Answer]\n> Yes = Accept\n> No = Refuse',
                open.project,
                open.chapters,
                chapter().id,
                choiceTarget,
                layout,
                storyWords.en,
            ),
            choiceTarget,
        )

        // The undo steps still name calm, A and B: they stay until those steps go.
        expect(open.project.music.map(track => track.name)).toEqual(['calm', 'loud'])

        while (open.canUndo) {
            await open.undo()
        }
        await open.editNodes(
            chapter().id,
            previewNodeEdit('A, at last.', open.project, open.chapters, chapter().id, pageTarget, layout, storyWords.en),
            pageTarget,
        )
        expect(open.project.music.map(track => track.name)).toEqual(['calm'])
        expect(open.project.decisions[0]?.values.map(value => value.name)).toEqual(['A', 'B'])

        // A background with a file is not thrown away unasked: it is offered.
        const street = { type: 'replace' as const, nodeId: page.id }

        await open.editNodes(
            chapter().id,
            previewNodeEdit('A, without the street.', open.project, open.chapters, chapter().id, street, layout, storyWords.en),
            street,
        )
        expect(open.unusedNamesKept.map(name => `${name.kind} ${name.name}`)).toEqual(['background street'])
        await open.removeUnusedName(required(open.unusedNamesKept[0]))
        expect([open.project.backgrounds, open.project.assets]).toEqual([[], []])
    })

    it('store pages edited as text, new characters included, and undo them', async () => {
        const { store, open, environment } = await projectWith('# One\nA.\nB.')
        const chapter = () => required(open.chapters[0])
        const pageId = required(flattenStoredNodes(chapter().nodes).find(node => node.type === 'page' && node.text === 'B.')).id
        const target = { type: 'replace' as const, nodeId: pageId }

        const preview = previewNodeEdit('— Jules: B, said by Jules.', open.project, open.chapters, chapter().id, target, layout, storyWords.en)

        expect(await open.editNodes(chapter().id, preview, target)).toEqual([pageId])

        const reopened = await OpenProject.open(store, open.project.id, environment)

        expect(pageTexts(reopened.chapters[0])).toEqual(['A.', 'B, said by Jules.'])
        expect(reopened.project.characters.map(character => character.name)).toEqual(['Jules'])
        await open.undo()
        expect(pageTexts(chapter())).toEqual(['A.', 'B.'])
    })
})

describe('projects made from a game', () => {
    async function sampleGame() {
        const { open } = await projectWith('# One\n[music: calm]\nHello.')

        await open.addFiles([file('calm.ogg', 'audio/ogg', 1)])
        return open.exportGame('1.0', open.project.chapterOrder, new Date(NOW))
    }

    it('name the copy after the project that has its name: (2), then the first number free', () => {
        expect(freshCopyName('Knee-Deep', ['Knee-Deep'])).toBe('Knee-Deep (2)')
        expect(freshCopyName('Knee-Deep', ['Knee-Deep', 'Knee-Deep (2)', 'Knee-Deep (4)'])).toBe('Knee-Deep (3)')
    })

    it('are new projects under a new identifier, whatever project has the game’s', async () => {
        const bytes = await sampleGame()
        const memory = memoryProjectStore()
        const environment = countingEnvironment({ date: NOW })
        const mine = await createNewProject(memory.store, 'The Letter', 'en', environment)
        const original = await createProjectFromGame(memory.store, bytes, 'The Letter', environment)
        const copy = await createProjectFromGame(memory.store, bytes, 'The Letter (2)', environment)

        expect(new Set([mine.id, original.id, copy.id]).size).toBe(3)
        expect((await listProjects(memory.store)).map(project => project.name).sort()).toEqual(['The Letter', 'The Letter', 'The Letter (2)'])
        // Each has its own chapters and files; the one that was there is as it was.
        const reopened = await OpenProject.open(memory.store, copy.id, environment)

        expect(reopened.chapters.map(chapter => chapter.title)).toEqual(['One'])
        expect(memory.assets.size).toBe(2)
        expect((await OpenProject.open(memory.store, mine.id, environment)).chapters).toEqual([])
    })

    it('never delete a project that carries the identifier of the game', async () => {
        const bytes = await sampleGame()
        const memory = memoryProjectStore()
        const gameId = (await readGameArchive(bytes)).manifest.project.id
        const environment = countingEnvironment({ date: NOW })

        await memory.store.writeProject({
            ...(await createNewProject(memoryProjectStore().store, 'Mine', 'en', environment)),
            id: gameId,
            name: 'Mine',
        })
        await createProjectFromGame(memory.store, bytes, 'The Letter', environment)
        expect((await memory.store.readProject(gameId) as { name: string }).name).toBe('Mine')
        expect(await listProjects(memory.store)).toHaveLength(2)
    })
})
