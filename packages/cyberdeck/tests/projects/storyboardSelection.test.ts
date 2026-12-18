import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { verticalNeighbour } from '../../src/projects/storyboard/boardGeometry'
import { stopScopes } from '@cyberdeck/stage/testing'
import { messagesIn } from '../../src/i18n/messages'
import { settle, storyboardOver } from './storyboardHarness'

afterEach(stopScopes)

const PAGES = '# One\nOne.\n\nTwo.\n\nThree.'
const WITH_BLOCK = '# One\n[choice: Door]\n> Left = Left\n> Right = Right\n[if: Door is Left]\nInside.\n[end]\nAfter.'

describe('storyboard selection', () => {
    it('starts on the first element, and extends the selection with Shift held', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board, calls } = storyboard

        selection.handleAction('focusNext', false)
        expect(board.focusedId.value).toBe(storyboard.idOf('One.'))
        selection.handleAction('focusNext', true)
        selection.handleAction('focusNext', true)
        expect(board.shownSelection.value.ids).toEqual(['One.', 'Two.', 'Three.'].map(storyboard.idOf))
        await nextTick()
        expect(calls.at(-1)).toBe(`scroll:${storyboard.idOf('Three.')}`)
        selection.handleAction('leave', false)
        expect(board.shownSelection.value.ids).toEqual([])
    })

    it('toggles the focused element, selects its whole list, and opens nothing with several selected', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board, editing } = storyboard

        selection.handleAction('focusLast', false)
        selection.handleAction('toggleSelected', false)
        expect(board.shownSelection.value.ids).toEqual([storyboard.idOf('Three.')])
        selection.handleAction('selectAll', false)
        expect(board.shownSelection.value.ids).toHaveLength(3)
        selection.handleAction('edit', false)
        expect(board.hint.value).toBe(storyboard.text.severalSelected({ count: 3 }))
        expect(editing.editing.value).toBeNull()
    })

    it('selects by clicks: alone, toggled with Ctrl, up to the anchor with Shift', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board } = storyboard
        const [one, two, three] = ['One.', 'Two.', 'Three.'].map(storyboard.idOf)

        selection.pick(one ?? '', { extend: false, toggle: false })
        expect(board.isPanelShown.value).toBe(true)
        selection.pick(three ?? '', { extend: true, toggle: false })
        expect(board.shownSelection.value.ids).toEqual([one, two, three])
        selection.pick(three ?? '', { extend: false, toggle: true })
        expect(board.shownSelection.value.ids).toEqual([one, two])
    })

    it('goes to the element below, nearest horizontally, as laid out on the screen', () => {
        const rects = new Map([
            ['top', { top: 0, bottom: 10, left: 50, width: 10 }],
            ['below-far', { top: 20, bottom: 30, left: 0, width: 10 }],
            ['below-near', { top: 20, bottom: 30, left: 48, width: 10 }],
            ['further', { top: 40, bottom: 50, left: 50, width: 10 }],
        ])
        const rectOf = (elementId: string) => rects.get(elementId)

        expect(verticalNeighbour(rectOf, 'top', ['below-far', 'below-near', 'further'], 1)).toBe('below-near')
        expect(verticalNeighbour(rectOf, 'further', ['top', 'below-far'], -1)).toBe('below-far')
        expect(verticalNeighbour(rectOf, 'top', ['top'], -1)).toBeUndefined()
    })

    it('opens a block on Enter, and leaves it on Escape, back on the block', async () => {
        const storyboard = await storyboardOver(WITH_BLOCK)
        const { selection, board, calls } = storyboard
        const block = board.gridItems.value.find(item => item.element?.kind === 'block')

        selection.openElement(block?.id)
        expect(board.blockId.value).toBe(block?.id)
        expect(board.focusedId.value).toBe(storyboard.idOf('Inside.'))
        expect(calls).toContain('board')
        selection.handleAction('leave', false)
        expect(board.blockId.value).toBeNull()
        expect(board.focusedId.value).toBe(block?.id)
    })

    it('comes to the board on the first element from elsewhere, and into the edit from the board', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board, editing, calls, place } = storyboard

        selection.goToBoard()
        expect(board.focusedId.value).toBe(storyboard.idOf('One.'))
        expect(board.shownSelection.value.ids).toEqual([storyboard.idOf('One.')])
        editing.startAdding()
        place.value = 'board'
        await nextTick()
        calls.length = 0
        selection.goToBoard()
        await nextTick()
        expect(calls).toEqual(['editor'])
    })

    it('toggles the panel, and leaves no action and the shortcuts panel\'s key to the page', async () => {
        const { selection, board } = await storyboardOver(PAGES)

        selection.togglePanel()
        expect(board.isPanelShown.value).toBe(true)
        selection.togglePanel()
        expect(board.isPanelShown.value).toBe(false)
        expect(selection.handleAction(null, false)).toBe(false)
        expect(selection.handleAction('showShortcuts', false)).toBe(false)
        expect(selection.handleAction('focusNext', false)).toBe(true)
    })

    it('answers a request from another tab once', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { board, context } = storyboard
        const request = { kind: 'togglePanel' as const, count: 1 }

        context.storyboardRequest.value = request
        await settle()
        expect(board.isPanelShown.value).toBe(true)
        context.storyboardRequest.value = { ...request }
        context.storyboardRequest.value = request
        await settle()
        expect(board.isPanelShown.value).toBe(true)
    })

    it('previews from the focused card', async () => {
        const storyboard = await storyboardOver(PAGES)

        storyboard.selection.handleAction('focusFirst', false)
        storyboard.selection.handleAction('previewFromHere', false)
        expect(storyboard.previews).toEqual([`${storyboard.context.chapters.value[0]?.id ?? ''}:${storyboard.idOf('One.')}`])
    })
})

describe('storyboard moves', () => {
    it('moves the selection forward and follows it', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board } = storyboard

        selection.pick(storyboard.idOf('One.'), { extend: false, toggle: false })
        selection.handleAction('moveSelectionForward', false)
        await settle()
        expect(storyboard.pageTexts()).toEqual(['Two.', 'One.', 'Three.'])
        expect(board.shownSelection.value.ids).toEqual([storyboard.idOf('One.')])
    })

    it('cuts the selection and pastes it after the focus; with nothing moved, says so', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board, moves } = storyboard

        selection.pick(storyboard.idOf('One.'), { extend: false, toggle: false })
        selection.handleAction('cut', false)
        expect(moves.cutIds.value).toEqual([storyboard.idOf('One.')])
        expect(board.hint.value).toBe(storyboard.text.cut({ count: 1, pasteKeys: 'Ctrl+V' }))
        storyboard.shownLocale.value = 'fr'
        expect(board.hint.value).toBe(messagesIn('fr').storyboard.cut({ count: 1, pasteKeys: 'Ctrl+V' }))
        storyboard.shownLocale.value = 'en'
        selection.handleAction('focusLast', false)
        await moves.paste()
        expect(storyboard.pageTexts()).toEqual(['Two.', 'Three.', 'One.'])
        expect(moves.cutIds.value).toEqual([])
    })

    it('says nothing moved when what was cut cannot go where the focus is', async () => {
        const storyboard = await storyboardOver(WITH_BLOCK)
        const { selection, board, moves } = storyboard
        const block = board.gridItems.value.find(item => item.element?.kind === 'block')

        selection.pick(block?.id ?? '', { extend: false, toggle: false })
        selection.handleAction('cut', false)
        selection.openElement(block?.id)
        await moves.paste()
        expect(board.hint.value).toBe(storyboard.text.nothingMoved)
        expect(moves.cutIds.value).toEqual([block?.id])
    })

    it('forgets what was cut on Escape at the chapter level, then goes up to the story', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board, moves } = storyboard

        selection.pick(storyboard.idOf('Two.'), { extend: false, toggle: false })
        selection.handleAction('cut', false)
        selection.handleAction('leave', false)
        expect(moves.cutIds.value).toEqual([])
        expect(board.isStoryLevel.value).toBe(false)
        selection.handleAction('leave', false)
        expect(board.isStoryLevel.value).toBe(true)
    })

    it('removes the selection, focusing what took its place, and undoes it', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, board, successes, common } = storyboard
        const threeId = storyboard.idOf('Three.')

        selection.pick(storyboard.idOf('Two.'), { extend: false, toggle: false })
        selection.handleAction('remove', false)
        await settle()
        expect(storyboard.pageTexts()).toEqual(['One.', 'Three.'])
        expect(board.focusedId.value).toBe(threeId)
        selection.handleAction('undo', false)
        await settle()
        expect(storyboard.pageTexts()).toEqual(['One.', 'Two.', 'Three.'])
        expect(successes.at(-1)).toBe(storyboard.open.canUndo ? common.undone : common.undoneLast)
    })

    it('asks before moving while the edit open has changes, and moves once they are dropped', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { selection, editing } = storyboard

        editing.startAdding()

        if (editing.editing.value === null) {
            throw new Error('Not editing')
        }
        editing.editing.value.text = 'New.'
        selection.pick(storyboard.idOf('One.'), { extend: false, toggle: false })
        selection.handleAction('moveSelectionForward', false)
        await settle()
        expect(editing.pending.value?.question).toBe(storyboard.text.unsavedBeforeMoving)
        expect(storyboard.pageTexts()).toEqual(['One.', 'Two.', 'Three.'])
        editing.answerDiscard()
        await settle()
        expect(storyboard.pageTexts()).toEqual(['Two.', 'One.', 'Three.'])
    })
})

describe('storyboard drag and drop', () => {
    it('drags an element not selected alone, and drops it on the side of the element the pointer is on', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { moves, board } = storyboard
        const [one, two, three] = ['One.', 'Two.', 'Three.'].map(storyboard.idOf)

        board.selection.value = { containerId: null, ids: [two ?? ''] }
        expect(moves.startDrag(one ?? '')).toBe('1 storyboard entry')
        expect(board.shownSelection.value.ids).toEqual([one])
        moves.dragOver(three ?? '', 70, { left: 0, width: 100 })
        expect(moves.dropTarget.value).toEqual({ elementId: three, side: 'after' })
        await moves.drop()
        expect(storyboard.pageTexts()).toEqual(['Two.', 'Three.', 'One.'])
        expect(moves.dropTarget.value).toBeNull()
    })

    it('drops after the last element of a list over its empty end; ignores the pointer when not dragging', async () => {
        const storyboard = await storyboardOver(PAGES)
        const { moves } = storyboard

        moves.dragOverLane(null)
        expect(moves.dropTarget.value).toBeNull()
        moves.startDrag(storyboard.idOf('One.'))
        moves.dragOverLane(0)
        expect(moves.dropTarget.value).toEqual({ elementId: storyboard.idOf('Three.'), side: 'after' })
        moves.endDrag()
        expect(moves.dropTarget.value).toBeNull()
    })

    it('drops on an entry of the path out to that level, after the block it came from, and not on the level shown', async () => {
        const storyboard = await storyboardOver('# One\n[choice: Door]\n> Left = Left\n> Right = Right\n'
            + '[if: Door is Left]\nOuter.\n[if: Door is Right]\nInner.\n[end]\n[end]\nAfter.')
        const { moves, board, nodes } = storyboard
        const [outer, inner] = nodes().filter(node => node.type === 'condition')
        const innerPage = storyboard.idOf('Inner.')
        const pagesOf = (containerId: string | undefined) => {
            const found = nodes().find(node => node.id === containerId)

            return found?.type === 'condition' ? found.branches[0]?.nodes.map(node => node.type === 'page' ? node.text : node.type) : []
        }

        board.blockId.value = inner?.id ?? null
        await nextTick()
        expect(board.level.value?.path.map(entry => entry.id)).toEqual([outer?.id, inner?.id])
        moves.startDrag(innerPage)
        await moves.dropOnPath(1)
        await settle()
        expect(pagesOf(inner?.id)).toEqual(['Inner.'])
        await moves.dropOnPath(0)
        await settle()
        expect(pagesOf(outer?.id)).toEqual(['Outer.', 'condition', 'Inner.'])
        moves.startDrag(innerPage)
        await moves.dropOnPath(null)
        await settle()
        expect(board.chapter.value?.nodes.map(node => node.type === 'page' ? node.text : node.type)).toEqual(['choice', 'condition', 'Inner.', 'After.'])
    })
})

describe('storyboard moves to the element below or above', () => {
    it('moves the selection to the place of the element below or above: after it in the same list, before it in another', async () => {
        const storyboard = await storyboardOver('# One\nOne.\n\nTwo.\n\nThree.\n\nFour.')
        const { selection, rects } = storyboard
        const [one, two, three, four] = ['One.', 'Two.', 'Three.', 'Four.'].map(storyboard.idOf)

        rects.set(one ?? '', { top: 0, bottom: 10, left: 0, width: 10 })
        rects.set(two ?? '', { top: 0, bottom: 10, left: 100, width: 10 })
        rects.set(three ?? '', { top: 20, bottom: 30, left: 0, width: 10 })
        rects.set(four ?? '', { top: 20, bottom: 30, left: 100, width: 10 })
        selection.pick(one ?? '', { extend: false, toggle: false })
        selection.handleAction('moveSelectionDown', false)
        await settle()
        expect(storyboard.pageTexts()).toEqual(['Two.', 'Three.', 'One.', 'Four.'])
        selection.pick(four ?? '', { extend: false, toggle: false })
        selection.handleAction('moveSelectionUp', false)
        await settle()
        expect(storyboard.pageTexts()).toEqual(['Four.', 'Two.', 'Three.', 'One.'])
    })

    it('moves the selection down into another branch, before its element or into it when empty; nowhere below, nothing moves', async () => {
        const storyboard = await storyboardOver('# One\n[choice: Door]\n> Left = Left\n> Right = Right\n'
            + '[if: Door is Left]\nIn one.\nIn two.\n[else if: Door is Right]\n[else]\nOut.\n[end]\nAfter.')
        const { selection, board, rects, moves, nodes } = storyboard
        const block = board.gridItems.value.find(item => item.element?.kind === 'block')

        selection.openElement(block?.id)
        await nextTick()
        const [inOne, inTwo, out] = ['In one.', 'In two.', 'Out.'].map(storyboard.idOf)
        const emptyLane = board.gridItems.value.find(item => item.element === null)
        const branchTexts = () => {
            const found = nodes().find(node => node.id === block?.id)

            return found?.type === 'condition'
                ? found.branches.map(branch => branch.nodes.map(node => node.type === 'page' ? node.text : node.type))
                : []
        }

        rects.set(inOne ?? '', { top: 0, bottom: 10, left: 0, width: 10 })
        rects.set(inTwo ?? '', { top: 0, bottom: 10, left: 100, width: 10 })
        rects.set(emptyLane?.id ?? '', { top: 20, bottom: 30, left: 0, width: 10 })
        rects.set(out ?? '', { top: 40, bottom: 50, left: 100, width: 10 })
        selection.pick(inOne ?? '', { extend: false, toggle: false })
        selection.handleAction('moveSelectionDown', false)
        await settle()
        expect(branchTexts()).toEqual([['In two.'], ['In one.'], ['Out.']])
        rects.set(inOne ?? '', { top: 20, bottom: 30, left: 0, width: 10 })
        rects.set(out ?? '', { top: 20, bottom: 30, left: 100, width: 10 })
        selection.pick(inTwo ?? '', { extend: false, toggle: false })
        selection.handleAction('moveSelectionDown', false)
        await settle()
        expect(branchTexts()).toEqual([[], ['In one.'], ['In two.', 'Out.']])
        selection.pick(out ?? '', { extend: false, toggle: false })
        await moves.moveSelectionVertically(1)
        await settle()
        expect(branchTexts()).toEqual([[], ['In one.'], ['In two.', 'Out.']])
    })
})
