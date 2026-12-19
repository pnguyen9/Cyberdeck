import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { required, type LevelElement, type StoredChoiceOption, type StoredCondition } from '@cyberdeck/core'
import { stopScopes } from '@cyberdeck/stage/testing'
import {
    blockMarks,
    blockTitle,
    cardFace,
    cardOptions,
    collapsedTitle,
    endingMark,
    entryLine,
    optionsLine,
    stagingCount,
    unreachableMark,
    type CardFaceLabels,
} from '../../src/projects/storyboard/cardText'
import { documentTitle } from '../../src/projects/storyboard/documentTitle'
import { addPageLabel } from '../../src/projects/storyboard/storyboardInspector'
import { storyboardOver } from './storyboardHarness'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const words = messagesIn('en').storyboard
const french = messagesIn('fr').storyboard

/** A block of the grid, from its chapter's text. */
async function blockOf(storyText: string) {
    const { board } = await storyboardOver(storyText)
    const element = (board.level.value?.lanes ?? []).flatMap(lane => lane.elements).find(candidate => candidate.kind === 'block')

    if (element?.kind !== 'block') {
        throw new Error('No block')
    }
    return element
}

const DOOR = '# One\nA.\n[choice: Door]\n> Open = Open\n> Leave = Leave\n'
const condition: StoredCondition = { type: 'is', decisionId: 'key', valueId: 'held', negated: false }
const conditionText = () => 'Key is remembered'

function options(count: number): StoredChoiceOption[] {
    return Array.from({ length: count }, (_unused, optionIndex): StoredChoiceOption => ({
        id: `option-${String(optionIndex)}`,
        text: `Option ${String(optionIndex)}`,
        valueId: `value-${String(optionIndex)}`,
        condition: optionIndex === 0 ? condition : null,
        ...optionIndex === 1 ? { timeout: true } : {},
    }))
}

describe('storyboard card text', () => {
    it('marks a block by the routes ending inside it, and by its pages never reached', async () => {
        const everyRoute = await blockOf(`${DOOR}[if: Door is Open]\nIn.\n[ending: In]\n[else]\nOut.\n[ending: Out]\n[end]`)
        const oneRoute = await blockOf(`${DOOR}[if: Door is Open]\nIn.\n[ending: In]\nLost.\n[else]\nOut.\n[end]\nAfter.`)
        const noRoute = await blockOf(`${DOOR}[if: Door is Open]\nIn.\n[else]\nOut.\n[end]\nAfter.`)

        expect(endingMark(everyRoute, words)).toBe('★ every path ends')
        expect(endingMark(oneRoute, words)).toBe('★ 1 path ends')
        expect(endingMark(noRoute, words)).toBeNull()
        expect(unreachableMark(oneRoute, words)).toBe('⚠ 1 never reached')
        expect(unreachableMark(noRoute, words)).toBeNull()
        expect(unreachableMark({ ...oneRoute, isUnreachable: true }, words)).toBeNull()
    })

    it('lists a block\'s marks in order, a loop never stopping first, and titles a block or a loop', async () => {
        const oneRoute = await blockOf(`${DOOR}[if: Door is Open]\nIn.\n[ending: In]\nLost.\n[else]\nOut.\n[end]\nAfter.`)

        expect(blockMarks(oneRoute, words)).toEqual([
            { kind: 'ending', text: '★ 1 path ends' },
            { kind: 'unreachable', text: '⚠ 1 never reached' },
        ])
        expect(blockMarks({ ...oneRoute, isEndless: true, endingRouteCount: 0, unreachablePageCount: 0 }, words))
            .toEqual([{ kind: 'unreachable', text: words.neverStops }])
        expect(blockTitle('condition', 'if Door is Open', words)).toBe(words.block({ condition: 'if Door is Open' }))
        expect(blockTitle('loop', 'repeats until a break', words)).toBe(words.loop)
    })

    it('counts a page\'s staging, before its text and inside it', async () => {
        const { nodes } = await storyboardOver('# One\n[bg: rooftop]\nHello [shake] there.')
        const page = required(nodes().find(node => node.type === 'page'))

        expect(stagingCount(page)).toBe(2)
    })

    it('names a stacked block by its kind, and lists a page, a choice and a marker of an open one in one line each', async () => {
        const block = await blockOf(`${DOOR}[if: Door is Open]\nIn.\n[ending: In]\n[else]\n[choice: Door]\n> Open = Open\n> Leave = Leave\n[end]`)
        const entries = block.branches.flatMap(branch => branch.elements).flatMap(inner => inner.kind === 'entry' ? [inner.entry] : [])
        const marker = required(entries.find(entry => entry.type === 'marker'))

        expect(collapsedTitle('loop', words)).toBe(words.collapsedLoop)
        expect(collapsedTitle('condition', french)).toBe(french.collapsedBranches)
        expect(entries.map(entry => entryLine(entry, words))).toEqual(['In.', marker.text, 'choice'])
        expect(marker.text).not.toBe('')
    })

    it('shows up to three options on a card, else two and how many more', () => {
        const three = cardOptions(options(3), conditionText, words)
        const five = cardOptions(options(5), conditionText, words)

        expect(three.shown.map(option => option.text)).toEqual(['Option 0', 'Option 1', 'Option 2'])
        expect(three.more).toBeNull()
        expect(five.shown.map(option => option.text)).toEqual(['Option 0', 'Option 1'])
        expect(five.more).toBe('+3 more options')
        expect(five.shown[0]).toEqual({
            id: 'option-0',
            symbol: '›',
            text: 'Option 0',
            condition: 'if Key is remembered',
            hint: 'Offered only if Key is remembered',
        })
        expect(five.shown[1]).toMatchObject({ symbol: '⏱', condition: null, hint: undefined })
    })

    it('writes a choice\'s options on one line, their conditions in the editor\'s language', () => {
        expect(optionsLine(options(3), conditionText, words)).toBe('Option 0 (if Key is remembered) / ⏱ Option 1 / Option 2')
        expect(optionsLine(options(1), conditionText, french)).toBe('Option 0 (si Key is remembered)')
        expect(cardOptions(options(1), conditionText, french).shown[0]?.condition).toBe('si Key is remembered')
    })

    it('titles a chapter, an untitled one and a scene', () => {
        const titleWords = { sceneLabel: ({ title }: { title: string | number }) => `Scene: ${String(title)}`, untitledChapter: 'Untitled chapter' }

        expect(documentTitle({ title: 'One' }, false, titleWords)).toBe('One')
        expect(documentTitle({ title: null }, false, titleWords)).toBe('Untitled chapter')
        expect(documentTitle({ title: 'Caught' }, true, titleWords)).toBe('Scene: Caught')
    })

    it('words the panel\'s add button for where the page goes', () => {
        expect(addPageLabel('firstPage', words)).toBe(words.writeFirstPage)
        expect(addPageLabel('emptySlot', words)).toBe(words.writePageHere)
        expect(addPageLabel('afterFocus', words)).toBe(words.addPageAfter)
    })
})

/** The grid's elements of a chapter, at its own level. */
async function elementsOf(storyText: string) {
    const { board } = await storyboardOver(storyText)

    return (board.level.value?.lanes ?? []).flatMap(lane => lane.elements)
}

/** A marker's text as the storyboard words it. */
function markerText(element: LevelElement): string {
    if (element.kind !== 'entry' || element.entry.type !== 'marker') {
        throw new Error('Not a marker')
    }
    return element.entry.text
}

const faceLabels: CardFaceLabels = {
    words,
    pageCount: count => messagesIn('en').common.pageCount({ count }),
    speakerName: speakerId => speakerId === null ? null : 'Ann',
    decisionName: () => 'Door',
    conditionText,
    branchColor: branch => `colour-${branch}`,
    walkMapOf: walk => walk.dungeonId === 'gone' ? null : { dungeon: 'Cellar', map: { columns: 1, rows: 1, squares: [] } },
}

describe('storyboard card face', () => {
    it('shows a page by its number, speaker, text and staging, and a choice by its decision and options', async () => {
        const elements = await elementsOf('# One\n— Ann: [bg: rooftop]Hello.\nPlain.\n[choice: Door 5s]\n> Open = Open\n> Leave = Leave [timeout]')
        const [speaking, plain, choice] = elements.map(element => cardFace(element, faceLabels))

        expect(speaking).toEqual({ kind: 'page', number: '1', speaker: 'Ann', text: 'Hello.', staging: '◧ 1' })
        expect(plain).toMatchObject({ kind: 'page', speaker: null, staging: null })
        expect(choice).toMatchObject({ kind: 'choice', number: '3', heading: `${words.choiceOf({ decision: 'Door' })} · ⏱` })
        expect(choice?.kind === 'choice' && choice.options.shown.map(option => option.text)).toEqual(['Open', 'Leave'])
    })

    it('shows a marker by its symbol and text', async () => {
        const marker = required((await elementsOf('# One\nA.\n[ending: Home]'))[1])

        expect(cardFace(marker, faceLabels)).toEqual({ kind: 'marker', symbol: '★', text: markerText(marker) })
    })

    it('shows a walk by its line and its dungeon drawn small, named for screen readers, without a map once the dungeon is gone', () => {
        const walk = { type: 'walk' as const, id: 'walk', dungeonId: 'cellar' }
        const entry = { type: 'marker' as const, id: 'walk', node: walk, text: 'walk: Cellar', branch: '', slot: { containerId: null, index: 1 } }
        const element: LevelElement = {
            kind: 'entry',
            id: 'walk',
            containerId: null,
            index: 0,
            isUnreachable: false,
            entry,
        }

        expect(cardFace(element, faceLabels)).toEqual({
            kind: 'walk',
            symbol: '⚑',
            text: 'walk: Cellar',
            map: { columns: 1, rows: 1, squares: [] },
            mapLabel: words.walkMap({ dungeon: 'Cellar' }),
        })
        const gone: LevelElement = { ...element, entry: { ...entry, node: { ...walk, dungeonId: 'gone' } } }

        expect(cardFace(gone, faceLabels)).toMatchObject({ kind: 'walk', map: null, mapLabel: '' })
    })

    it('opens a block on its branches, each coloured and named, listing what each holds in one line', async () => {
        const block = await blockOf(`${DOOR}[if: Door is Open]\nIn.\n[ending: In]\n[else]\n[end]\nAfter.`)
        const face = cardFace(block, faceLabels)
        const ending = required(block.branches[0]?.elements[1])

        if (face.kind !== 'open') {
            throw new Error('Not open')
        }
        expect(face.title).toBe(words.block({ condition: 'if Door is Open' }))
        expect(face.marks).toEqual(blockMarks(block, words))
        expect(face.routes.map(route => [route.colour, route.name, route.empty])).toEqual([
            ['colour-a', 'if Door is Open ★', null],
            ['colour-b', 'else', words.nothing],
        ])
        expect(face.routes[0]?.minis.map(mini => [mini.kind, mini.number, mini.text])).toEqual([
            ['card', '3a', 'In.'],
            ['marker', null, `★ ${markerText(ending)}`],
        ])
    })

    it('stacks a block past the limit, its kind, first branch, routes and pages summed up', async () => {
        const block = await blockOf(`${DOOR}[if: Door is Open]\nIn.\nOn.\n[else]\nOut.\n[end]`)

        expect(cardFace({ ...block, isCollapsed: true }, faceLabels)).toEqual({
            kind: 'stack',
            numbers: block.numbers,
            title: words.collapsedBranches,
            text: 'if Door is Open',
            summary: `${words.routes({ count: 2 })} · 3 pages`,
            marks: [],
        })
    })
})

describe('storyboard board', () => {
    it('names the focused element for screen readers as the view shown marks it, and tells when it is never reached', async () => {
        const { board, idOf } = await storyboardOver('# One\nFirst.\n[ending: Home]\nLost.')

        expect(board.activeDescendantId.value).toBeUndefined()
        board.focusedId.value = idOf('Lost.')
        expect(board.activeDescendantId.value).toBe(`element-${idOf('Lost.')}`)
        expect(board.isFocusUnreached.value).toBe(true)
        board.view.value = 'tree'
        expect(board.activeDescendantId.value).toBe(`entry-${idOf('Lost.')}`)
        board.focusedId.value = idOf('First.')
        expect(board.isFocusUnreached.value).toBe(false)
    })

    it('places a page added from the panel after the focus, into the empty branch focused, or first in an empty chapter', async () => {
        const { board, context } = await storyboardOver(`${DOOR}[if: Door is Open]\n[else]\nOut.\n[end]`)
        const block = required((board.level.value?.lanes ?? []).flatMap(lane => lane.elements).find(element => element.kind === 'block'))

        expect(board.addPlace.value).toBe('afterFocus')
        board.blockId.value = block.id
        await nextTick()
        const emptySlot = required(board.gridItems.value.find(item => item.element === null))

        board.focusedId.value = emptySlot.id
        expect(board.isEmptySlot.value).toBe(true)
        expect(board.addPlace.value).toBe('emptySlot')
        context.chapters.value = context.chapters.value.map(chapter => ({ ...chapter, nodes: [] }))
        expect(board.addPlace.value).toBe('firstPage')
    })

    it('titles the chapter shown, and a scene as one', async () => {
        const { board, context } = await storyboardOver('# One\n[play: Caught]\nAfter.\n# Scene: Caught\nStop.')

        expect(board.chapterTitle.value).toBe('One')
        context.storyboardChapterId.value = required(context.scenes.value[0]).id
        await nextTick()
        expect(board.chapterTitle.value).toBe('Scene: Caught')
    })
})
