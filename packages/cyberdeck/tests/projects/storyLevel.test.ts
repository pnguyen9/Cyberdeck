import { previewImport, previewNodeEdit } from '@cyberdeck/core'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { storyWords } from '../../src/i18n/storyWords'
import { problemMessage } from '../../src/i18n/problemSentences'
import type { DocumentKind } from '../../src/projects/session/documentStarter'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { usePreparedDownload } from '../../src/projects/session/preparedDownload'
import { createProjectModel } from '../../src/projects/session/projectModel'
import type { StoryRoute } from '../../src/projects/storyboard/useStoryCards'
import { useStoryLevel } from '../../src/projects/storyboard/useStoryLevel'
import { DEFAULT_SHORTCUTS } from '../../src/shortcuts/shortcuts'
import { memoryLinks } from './memoryLinks'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-09T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

const ROUTES = `# Prologue
[choice: Route]
> Follow Marie = Marie
> Follow Jules = Jules
# Marie's route
[only if: Route is Marie]
The library.
# Marie's evening
[only if: Route is Marie]
The library at night.
# Epilogue
The end.
[ending: Home]`

/** The story's level over a project held in memory, made from the text given, with what it asked of the editor. */
async function storyLevelOver(storyText: string) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)
    const preview = previewImport(storyText, open.project, layout)

    expect(preview.problems).toEqual([])
    await open.importText(preview, { type: 'newChapters' }, 'letter.txt')
    const model = createProjectModel(open, error => String(error))
    const asked: string[] = []
    const { links, files } = memoryLinks()
    const storyLevel = inScope(() => useStoryLevel({
        ...model,
        preview: chapterId => {
            asked.push(`preview:${String(chapterId)}`)
            return Promise.resolve()
        },
        startEmptyDocument: (kind: DocumentKind, atIndex?: number) => {
            asked.push(`start:${kind}:${String(atIndex)}`)
            return Promise.resolve()
        },
        locale: () => 'en',
        messages: () => messagesIn('en').storyLevel,
        common: () => messagesIn('en').common,
        words: () => storyWords.en,
        describeProblem: problem => problemMessage(problem, 'en'),
        keysOf: actionId => actionId === 'undo' ? 'Ctrl+Z' : 'Key',
        shortcuts: () => DEFAULT_SHORTCUTS,
        layout,
        paragraphsAsWritten: () => false,
        textDownload: usePreparedDownload(links),
        openDocument: documentId => asked.push(`open:${documentId}`),
        showPanel: () => asked.push('panel'),
        screen: {
            focusBoard: () => asked.push('board'),
            revealCard: documentId => asked.push(`reveal:${documentId}`),
        },
    }))
    const idOf = (title: string) => {
        const found = model.documents.value.find(document => document.title === title)

        if (found === undefined) {
            throw new Error(`No chapter "${title}"`)
        }
        return found.id
    }

    return { storyLevel, model, asked, files, idOf }
}

/** Lets the project's writes and the next tick go by. */
async function settle() {
    for (let round = 0; round < 5; round++) {
        await nextTick()
        await Promise.resolve()
    }
}

describe('story level', () => {
    it('gathers chapters following one another under one condition in a route, each card saying its pages and endings', async () => {
        const { storyLevel } = await storyLevelOver(ROUTES)
        const cardsOf = (route: StoryRoute) => route.cards.map(card => `${String(card.number)} ${card.title}`)

        expect(storyLevel.routes.value.map(route => [route.condition, cardsOf(route)])).toEqual([
            [null, ['1 Prologue']],
            ['Route is Marie', ["2 Marie's route", "3 Marie's evening"]],
            [null, ['4 Epilogue']],
        ])
        expect(storyLevel.routes.value.at(-1)?.cards[0]?.note).toBe('1 page · ★ 1')
        expect(storyLevel.routes.value[0]?.cards[0]?.note).toBe('0 pages')
    })

    it('starts on the first card, steps through them by keys and reveals the card focused', async () => {
        const { storyLevel, asked, idOf } = await storyLevelOver(ROUTES)

        expect(storyLevel.focusedId.value).toBe(idOf('Prologue'))
        expect(storyLevel.activeDescendant.value).toBe(`story-${idOf('Prologue')}`)
        expect(storyLevel.runAction('focusNext')).toBe(true)
        expect(storyLevel.focusedId.value).toBe(idOf("Marie's route"))
        storyLevel.runAction('focusLast')
        expect(storyLevel.focusedId.value).toBe(idOf('Epilogue'))
        storyLevel.runAction('focusNext')
        expect(storyLevel.focusedId.value).toBe(idOf('Epilogue'))
        await nextTick()
        expect(asked.at(-1)).toBe(`reveal:${idOf('Epilogue')}`)
        expect(storyLevel.runAction('edit')).toBe(true)
        expect(asked.at(-1)).toBe(`open:${idOf('Epilogue')}`)
    })

    it('shows the panel, hidden in a narrow window, for a card clicked and for the question before removing one', async () => {
        const { storyLevel, asked, idOf } = await storyLevelOver(ROUTES)

        storyLevel.runAction('focusNext')
        expect(asked).not.toContain('panel')
        storyLevel.pick(idOf('Epilogue'))
        expect(asked.slice(-2)).toEqual(['panel', 'board'])
        storyLevel.runAction('remove')
        expect(asked.at(-1)).toBe('panel')
    })

    it('runs the action of a key pressed, and leaves to the page a key that names none', async () => {
        const { storyLevel, idOf } = await storyLevelOver(ROUTES)
        const press = (key: string) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false })

        expect(storyLevel.pressKey(press('ArrowRight'))).toBe(true)
        expect(storyLevel.focusedId.value).toBe(idOf("Marie's route"))
        expect(storyLevel.pressKey(press('q'))).toBe(false)
        expect(storyLevel.focusedId.value).toBe(idOf("Marie's route"))
    })

    it('moves the focused chapter by keys, and a cut one to after the focus', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver(ROUTES)
        const titles = () => model.chapters.value.map(chapter => chapter.title)

        storyLevel.runAction('moveSelectionForward')
        await settle()
        expect(titles()).toEqual(["Marie's route", 'Prologue', "Marie's evening", 'Epilogue'])
        storyLevel.pick(idOf('Epilogue'))
        storyLevel.runAction('cut')
        expect(storyLevel.cutId.value).toBe(idOf('Epilogue'))
        storyLevel.pick(idOf("Marie's route"))
        storyLevel.runAction('paste')
        await settle()
        expect(titles()).toEqual(["Marie's route", 'Epilogue', 'Prologue', "Marie's evening"])
        expect(storyLevel.cutId.value).toBeNull()
    })

    it('adds a chapter after the focused one, and previews from it', async () => {
        const { storyLevel, asked, idOf } = await storyLevelOver(ROUTES)

        storyLevel.pick(idOf("Marie's route"))
        expect(asked.at(-1)).toBe('board')
        storyLevel.runAction('addPage')
        expect(asked.at(-1)).toBe('start:chapter:2')
        storyLevel.runAction('previewFromHere')
        expect(asked.at(-1)).toBe(`preview:${idOf("Marie's route")}`)
    })

    it('offers the focused chapter as text, the link shown while it stays focused', async () => {
        const { storyLevel, files, idOf } = await storyLevelOver(ROUTES)

        storyLevel.exportText()
        expect(storyLevel.focusedText.value).toMatchObject({ fileName: 'Prologue.txt', label: 'Download Prologue.txt' })
        expect([...files.values()][0]).toContain('# Prologue')
        storyLevel.pick(idOf('Epilogue'))
        expect(storyLevel.focusedText.value).toBeNull()
    })

    it('sums up the card focused: its pages and where its text comes from, or why it is hollow in the language shown', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver(ROUTES)

        storyLevel.pick(idOf('Epilogue'))
        expect(storyLevel.focusedSummary.value).toBe('1 page · Imported from letter.txt on Dec 9, 2026')
        const newId = await model.open.addEmptyDocument('chapter', 'New')
        const target = { type: 'insert' as const, slot: { containerId: null, index: 0 } }
        const { open } = model

        await model.act(() => open.editNodes(newId, previewNodeEdit('Written.', open.project, open.documents, newId, target, layout, storyWords.en), target))
        storyLevel.pick(newId)
        expect(storyLevel.focusedSummary.value).toBe('1 page · Written in Cyberdeck')
        await model.act(() => model.open.showLanguage('fr'))
        storyLevel.pick(idOf('Prologue'))
        expect(storyLevel.focusedSummary.value).toBe(messagesIn('en').storyLevel.hollowHelp({ language: 'French' }))
    })
})

describe('story level, removing chapters and scenes', () => {
    it('asks before removing, saying the text imported stays, and removes the chapter with a way back', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver(ROUTES)

        expect(storyLevel.runAction('remove')).toBe(true)
        expect(storyLevel.removingId.value).toBe(idOf('Prologue'))
        expect(storyLevel.removeQuestion.value).toBe('Remove Prologue? The text you imported it from isn’t touched.')
        expect(storyLevel.movedNote.value).toBeNull()
        expect(storyLevel.runAction('leave')).toBe(false)
        expect(storyLevel.removingId.value).toBeNull()
        storyLevel.askRemove()
        await storyLevel.confirmRemove()
        expect(model.chapters.value.map(chapter => chapter.title)).not.toContain('Prologue')
        expect(model.message.value).toBe('Prologue was removed. Ctrl+Z puts it back.')
        expect(storyLevel.removingId.value).toBeNull()
    })

    it('says the definitions a chapter declares move to Definitions when it is removed', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver(`# The Letter
[decision: Confession = Accept | Refuse]
Marie opens the letter.
# Epilogue
The end.`)

        storyLevel.pick(idOf('The Letter'))
        expect(storyLevel.movedNote.value).toBe('What it declares, Confession, stays declared: it moves to Definitions.')
        storyLevel.askRemove()
        await storyLevel.confirmRemove()
        expect(model.message.value).toBe('The Letter was removed. Confession is now in Definitions. Ctrl+Z puts it back.')
    })

    it('warns that removing a scene leaves the chapters playing it with nothing to play, and only then', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver('# One\n[play: Dream]\n# Scene: Dream\nA dream.')

        expect(storyLevel.playersWarning.value).toBeNull()
        storyLevel.pick(idOf('Dream'))
        expect(storyLevel.playersWarning.value).toBe('One plays it: without it, nothing would play there.')
        await model.act(() => model.open.removeChapter(idOf('One')))
        expect(storyLevel.playersWarning.value).toBeNull()
    })

    it('says who plays the scenes of a walk\'s menu and of its every step', async () => {
        const { storyLevel } = await storyLevelOver(
            '[dungeon: Cellar]\n# # # #\n# S D #\n[end]\n[at D: way out = Up]\n[every step: play Draught]\n# One\n[walk: Cellar from S facing east, menu Camp]\n# Scene: Draught\nCold.\n# Scene: Camp\nA rest.\n# Scene: Spare\nUnused.',
        )

        expect(storyLevel.sceneCards.value.map(card => card.note)).toEqual(['played by Dungeon: Cellar', 'played by One', 'played nowhere yet'])
    })

    it('names the dungeons whose marks play a scene, on its card and before removing it', async () => {
        const { storyLevel, idOf } = await storyLevelOver(
            '[dungeon: Cellar]\n# # # #\n# R D #\n[end]\n[at R: play Dream]\n[at D: way out = Up]\n# One\n[play: Dream]\n# Scene: Dream\nA dream.',
        )

        expect(storyLevel.sceneCards.value.map(card => card.note)).toEqual(['played by One and Dungeon: Cellar'])
        storyLevel.pick(idOf('Dream'))
        expect(storyLevel.playersWarning.value).toBe(
            'One plays it: without it, nothing would play there. Cellar plays it as the party walks: without it, nothing would play there.',
        )
    })
})

describe('story level, names and conditions', () => {
    it('renames a scene only to a name no other scene has', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver('# One\n[play: Dream]\n# Scene: Dream\nA dream.')
        const scene = model.scenes.value[0]

        expect(storyLevel.sceneCards.value.map(card => card.note)).toEqual(['played by One'])
        storyLevel.pick(scene?.id ?? '')
        expect([storyLevel.isScene.value, storyLevel.renameLabel.value]).toEqual([true, 'Scene name'])
        storyLevel.startRenaming()

        if (storyLevel.renaming.value !== null) {
            storyLevel.renaming.value.title = ' '
        }
        expect(storyLevel.renameProblem.value).toBe('A scene needs a name.')

        if (storyLevel.renaming.value !== null) {
            storyLevel.renaming.value.title = 'Nightmare'
        }
        await storyLevel.confirmRename()
        expect(model.scenes.value[0]?.title).toBe('Nightmare')
        expect(storyLevel.renaming.value).toBeNull()
        expect(storyLevel.focusedId.value).toBe(idOf('Nightmare'))
    })

    it('checks the condition as it is typed, and applies it to the chapter or its whole route', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver(ROUTES)

        storyLevel.pick(idOf("Marie's route"))
        await nextTick()
        expect(storyLevel.conditionDraft.value).toBe('Route is Marie')
        expect(storyLevel.applyToRouteLabel.value).toBe('Apply to its route, 2 chapters')
        storyLevel.conditionDraft.value = 'Mood is high'
        expect(storyLevel.conditionProblems.value).toHaveLength(1)
        await storyLevel.applyToRoute()
        expect(model.message.value).toBeNull()
        storyLevel.conditionDraft.value = ''
        await storyLevel.applyToRoute()
        expect(model.message.value).toBe('The 2 chapters are always played.')
        expect(storyLevel.routes.value.map(route => route.cards.length)).toEqual([1, 1, 1, 1])
    })

    it('applies the condition typed to the focused chapter alone, or plays it always when none is; with a problem, applies nothing', async () => {
        const { storyLevel, model, idOf } = await storyLevelOver(ROUTES)
        const conditions = () => storyLevel.routes.value.map(route => route.condition)

        storyLevel.pick(idOf("Marie's evening"))
        storyLevel.conditionDraft.value = 'Mood is high'
        await storyLevel.applyToChapter()
        expect(model.message.value).toBeNull()
        storyLevel.conditionDraft.value = 'Route is Jules'
        await storyLevel.applyToChapter()
        expect(model.message.value).toBe('The chapter is played under this condition.')
        expect(conditions()).toEqual([null, 'Route is Marie', 'Route is Jules', null])
        storyLevel.conditionDraft.value = ''
        await storyLevel.applyToChapter()
        expect(model.message.value).toBe('The chapter is always played.')
        expect(conditions()).toEqual([null, 'Route is Marie', null, null])
    })
})
