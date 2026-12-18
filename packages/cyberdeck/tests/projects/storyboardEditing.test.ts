import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { removeNodes, required } from '@cyberdeck/core'
import { messagesIn } from '../../src/i18n/messages'
import { NEW_BLOCK } from '../../src/projects/storyboard/useStoryboardEditing'
import { stopScopes } from '@cyberdeck/stage/testing'
import { settle, storyboardOver, type StoryboardHarness } from './storyboardHarness'

afterEach(stopScopes)

const STORY = '# One\nHello.\n\nGoodbye.'

/** The entry of the page in the board's tree, as Enter edits it. */
async function editingPage(pageText: string) {
    const storyboard = await storyboardOver(STORY)
    const entry = storyboard.board.entriesById.value.get(storyboard.idOf(pageText))

    if (entry?.type !== 'card') {
        throw new Error('No card')
    }
    storyboard.editing.startEditing(entry)
    await nextTick()
    return storyboard
}

describe('storyboard editing', () => {
    it('opens a page as text in the panel and puts the keyboard in the editor', async () => {
        const { editing, board, calls, text } = await editingPage('Hello.')

        expect(editing.editing.value?.text).toBe('Hello.')
        expect(editing.editingHeading.value).toBe(text.edit)
        expect(editing.isEditChanged.value).toBe(false)
        expect(board.isPanelShown.value).toBe(true)
        expect(calls).toContain('editor')
    })

    it('saves the changes, closes the edit and comes back on the card, selected', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing, board, calls, successes, text } = storyboard

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Hello there.'
        expect(editing.isEditChanged.value).toBe(true)
        expect(await editing.saveEdit()).toBe(true)
        expect(storyboard.pageTexts()).toEqual(['Hello there.', 'Goodbye.'])
        expect(editing.editing.value).toBeNull()
        expect(board.isPanelShown.value).toBe(false)
        expect(calls.at(-1)).toBe('board')
        expect(successes).toEqual([text.pageSaved])
        expect(board.shownSelection.value.ids).toEqual([storyboard.idOf('Hello there.')])
    })

    it('refuses to save new pages with no text', async () => {
        const { editing, text } = await storyboardOver(STORY)

        editing.startAdding()
        expect(editing.editing.value?.target.type).toBe('insert')
        expect(editing.editingHeading.value).toBe(text.newPages)
        expect(editing.canSaveEdit.value).toBe(false)
        expect(await editing.saveEdit()).toBe(false)
    })

    it('words the problems of the text open, each with its severity', async () => {
        const { editing } = await editingPage('Hello.')

        expect(editing.editProblems.value).toEqual([])

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = '[if: Nobody is Here]\nIn.\n[end]'
        expect(editing.editProblems.value.map(problem => problem.severity)).toContain('error')
        expect(editing.editProblems.value.every(problem => problem.text !== '')).toBe(true)
        expect(editing.canSaveEdit.value).toBe(false)
    })

    it('adds a block after the focus as an if and its else, ready for the condition', async () => {
        const { editing } = await storyboardOver(STORY)

        editing.startAddingBlock()
        expect(editing.editing.value?.text).toBe(NEW_BLOCK)
    })

    it('edits a choice from the graph with a new option, in the grid', async () => {
        const storyboard = await storyboardOver('# One\n[choice: Door]\n> Left\n> Right')
        const { editing, board, context } = storyboard
        const choice = storyboard.nodes().find(node => node.type === 'choice')

        board.view.value = 'graph'
        editing.addOptionFromGraph(context.chapters.value[0]?.id ?? '', choice?.id ?? '')
        await settle()
        expect(board.view.value).toBe('grid')
        expect(editing.editing.value?.text.endsWith('\n> ')).toBe(true)
    })
})

describe('storyboard editing with changes waiting', () => {
    it('opens another card at once when nothing changed, and asks first when something did', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing, board } = storyboard
        const goodbye = board.entriesById.value.get(storyboard.idOf('Goodbye.'))

        if (goodbye?.type !== 'card' || editing.editing.value === null) {
            throw new Error('No card')
        }
        editing.startEditing(goodbye)
        expect(editing.editing.value.text).toBe('Goodbye.')
        editing.editing.value.text = 'Farewell.'
        const hello = board.entriesById.value.get(storyboard.idOf('Hello.'))

        if (hello?.type !== 'card') {
            throw new Error('No card')
        }
        editing.startEditing(hello)
        expect(editing.pending.value?.question).toBe(storyboard.text.unsavedPage)
        storyboard.shownLocale.value = 'fr'
        expect(editing.pending.value?.question).toBe(messagesIn('fr').storyboard.unsavedPage)
        expect(editing.editing.value.text).toBe('Farewell.')
    })

    it('drops the changes on discard and runs what waited', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing, board, calls } = storyboard

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Changed.'
        editing.showView('tree')
        expect(board.view.value).toBe('grid')
        editing.answerDiscard()
        expect(editing.editing.value).toBeNull()
        expect(editing.pending.value).toBeNull()
        expect(board.view.value).toBe('tree')
        expect(calls.at(-1)).toBe('board')
        expect(storyboard.pageTexts()).toEqual(['Hello.', 'Goodbye.'])
    })

    it('saves first on save, then runs what waited; keeps editing on keep', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing, board } = storyboard

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Hi.'
        editing.showView('tree')
        editing.answerKeepEditing()
        expect(editing.pending.value).toBeNull()
        expect(editing.editing.value.text).toBe('Hi.')
        editing.showView('tree')
        await editing.answerSave()
        expect(storyboard.pageTexts()).toEqual(['Hi.', 'Goodbye.'])
        expect(board.view.value).toBe('tree')
    })

    it('asks before closing a page changed, and closes at once one unchanged', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing } = storyboard

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Hi.'
        editing.cancelEdit()
        expect(editing.pending.value?.question).toBe(storyboard.text.closeWithoutSaving)
        editing.answerDiscard()
        expect(editing.editing.value).toBeNull()
        const again = await editingPage('Hello.')

        again.editing.cancelEdit()
        expect(again.editing.editing.value).toBeNull()
        expect(again.board.focusedId.value).toBe(again.idOf('Hello.'))
    })
})

describe('storyboard editing in the Text view', () => {
    it('keeps the Text view open on the whole chapter, and reverts its changes in place', async () => {
        const storyboard = await storyboardOver(STORY)
        const { editing } = storyboard

        editing.showView('text')
        await settle()
        expect(editing.editing.value?.target.type).toBe('whole')
        expect(editing.editing.value?.text).toContain('Goodbye.')

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Rewritten.'
        expect(editing.unsavedQuestion()()).toBe(storyboard.text.unsavedText)
        editing.revertText()
        expect(editing.isEditChanged.value).toBe(false)
        expect(editing.editing.value.target.type).toBe('whole')
    })

    it('opens the Text view on the block opened in the grid, and opens it again after saving', async () => {
        const storyboard = await storyboardOver('# One\n[choice: Door]\n> Left = Left\n> Right = Right\n[if: Door is Left]\nInside.\n[end]\nAfter.')
        const { editing, board } = storyboard
        const block = required(storyboard.nodes().find(node => node.type === 'condition'))

        board.blockId.value = block.id
        editing.showView('text')
        await settle()
        expect(editing.editing.value?.target).toEqual({ type: 'replace', nodeId: block.id })
        expect(editing.editing.value?.text).toContain('Inside.')
        expect(editing.editing.value?.text).not.toContain('After.')

        required(editing.editing.value).text = '[if: Door is Left]\nIndoors.\n[end]'
        expect(await editing.saveEdit()).toBe(true)
        await settle()
        expect(storyboard.pageTexts()).toEqual(['Indoors.', 'After.'])
        expect(editing.editing.value?.text).toContain('Indoors.')
    })

    it('keeps changes as new pages when the card edited is gone, saying so; closes an edit unchanged', async () => {
        const storyboard = await editingPage('Goodbye.')
        const { editing, board } = storyboard

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Changed.'
        const removeGoodbye = (current: StoryboardHarness) => current.context.act(() => current.open.replaceChapter(
            removeNodes(required(current.board.chapter.value), [current.idOf('Goodbye.')], '2026-12-09T13:00:00.000Z'),
        ))

        await removeGoodbye(storyboard)
        await settle()
        expect(editing.editing.value.target.type).toBe('insert')
        expect(editing.editing.value.text).toBe('Changed.')
        expect(board.hint.value).toBe(storyboard.text.cardGone)
        storyboard.shownLocale.value = 'fr'
        expect(board.hint.value).toBe(messagesIn('fr').storyboard.cardGone)
        storyboard.shownLocale.value = 'en'
        const unchanged = await editingPage('Goodbye.')

        await removeGoodbye(unchanged)
        await settle()
        expect(unchanged.editing.editing.value).toBeNull()
    })
})

describe('storyboard editing, going up or away', () => {
    it('goes up to the story, asking first when there are changes', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing, board } = storyboard

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'Hi.'
        editing.goUpToStory()
        expect(board.isStoryLevel.value).toBe(false)
        editing.answerDiscard()
        expect(board.isStoryLevel.value).toBe(true)
        editing.openFromStory(storyboard.context.chapters.value[0]?.id ?? '')
        expect(board.isStoryLevel.value).toBe(false)
    })

    it('leaves at once with nothing changed, and asks about the page or the Text view before leaving changes', async () => {
        const storyboard = await editingPage('Hello.')
        const { editing, board } = storyboard
        const left: string[] = []

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.askBeforeLeaving(() => left.push('unchanged'))
        expect(left).toEqual(['unchanged'])
        editing.editing.value.text = 'Hi.'
        board.view.value = 'graph'
        editing.askBeforeLeaving(() => left.push('page'))
        expect(left).toEqual(['unchanged'])
        expect(editing.pending.value?.question).toBe(storyboard.text.unsavedPage)
        expect(board.view.value).toBe('grid')
        editing.answerDiscard()
        expect(left).toEqual(['unchanged', 'page'])

        const textView = await storyboardOver(STORY)

        textView.editing.showView('text')
        await settle()

        if (textView.editing.editing.value === null) {
            throw new Error('Not editing')
        }
        textView.editing.editing.value.text = 'Rewritten.'
        textView.editing.askBeforeLeaving(() => left.push('text'))
        expect(textView.editing.pending.value?.question).toBe(textView.text.unsavedText)
        expect(left).toEqual(['unchanged', 'page'])
    })
})
