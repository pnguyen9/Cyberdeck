import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { required, type StoredNode } from '@cyberdeck/core'
import { stopScopes } from '@cyberdeck/stage/testing'
import { inspectorContent, type InspectorWording } from '../../src/projects/storyboard/storyboardInspector'
import { treeRows, type TreeLabels, type TreeState } from '../../src/projects/storyboard/storyTree'
import { storyboardOver } from './storyboardHarness'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const words = messagesIn('en').storyboard
const DOOR = '# One\nA.\n[choice: Door]\n> Open = Open\n> Leave = Leave\n'
const labels = {
    speakerName: (speakerId: string | null) => speakerId === null ? null : 'Ann',
    decisionName: () => 'Door',
    valueName: (_decisionId: string, valueId: string) => `value ${valueId}`,
    conditionText: () => 'Key is remembered',
    stagingOf: () => ['Background: rooftop'],
    branchColor: (branch: string) => branch === '' ? undefined : `colour ${branch}`,
}
const wording: InspectorWording = {
    words,
    pageCount: count => messagesIn('en').common.pageCount({ count }),
    labels,
    keysOf: actionId => `<${actionId}>`,
}
const HOW = words.blockHow({ open: '<edit>', edit: '<editBlock>', move: '<moveSelectionForward>', remove: '<remove>' })

/** The panel's content with the focus on the page or node given, from the chapter's text. */
async function contentOn(storyText: string, find: (node: StoredNode) => boolean) {
    const { board, nodes } = await storyboardOver(storyText)

    board.focusedId.value = required(nodes().find(find)).id
    const entry = board.focusedEntry.value

    return {
        ...inspectorContent({ focusedEntry: entry, focusedBlock: board.focusedBlock.value, isEmptySlot: false }, wording),
        entryText: entry?.type === 'marker' ? entry.text : null,
    }
}

describe('storyboard panel content', () => {
    it('shows a page with its speaker, its text and its staging', async () => {
        const content = await contentOn('# One\n— Ann: Hello.', node => node.type === 'page')

        expect(content).toEqual({
            entryText: null,
            kind: 'page',
            heading: words.pageHeading({ number: '1', kind: 'dialogue' }),
            speaker: 'Ann',
            text: 'Hello.',
            staging: ['Background: rooftop'],
        })
    })

    it('shows a choice with its time to pick and its options, each with its value, condition and time running out', async () => {
        const { board, nodes } = await storyboardOver(DOOR)
        const choice = required(nodes().find(node => node.type === 'choice'))

        board.focusedId.value = choice.id
        const entry = required(board.focusedEntry.value)

        if (entry.type !== 'card' || entry.node.type !== 'choice') {
            throw new Error('Not a choice')
        }
        const [open, leave] = entry.node.options.map(option => option.valueId)
        const timed = {
            ...entry,
            node: {
                ...entry.node,
                timeLimitMs: 2500,
                options: entry.node.options.map((option, optionIndex) => optionIndex === 0
                    ? { ...option, condition: { type: 'is' as const, decisionId: 'key', valueId: 'held', negated: false } }
                    : { ...option, timeout: true as const }),
            },
        }

        expect(inspectorContent({ focusedEntry: timed, focusedBlock: null, isEmptySlot: false }, wording)).toEqual({
            kind: 'choice',
            heading: words.choiceHeading({ number: entry.number, decision: 'Door' }),
            timeToPick: words.timeToPick({ seconds: 2.5 }),
            options: [
                {
                    id: entry.node.options[0]?.id,
                    line: `Open → value ${String(open)}`,
                    condition: words.offeredOnlyIf({ condition: 'Key is remembered' }),
                    timeout: null,
                },
                { id: entry.node.options[1]?.id, line: `Leave → value ${String(leave)}`, condition: null, timeout: words.whenTimeRunsOut },
            ],
        })
        expect(inspectorContent({ focusedEntry: entry, focusedBlock: null, isEmptySlot: false }, wording)).toMatchObject({ timeToPick: null })
    })

    it('words a marker by its kind, an unset by what it takes away, and offers a definition\'s move and a scene to open', async () => {
        const story = '# One\n[decision: Mood = calm | sad]\n[set: Mood = calm]\n[unset: Mood]\n[play: Caught]\nAfter.\n# Scene: Caught\nStop.'
        const definition = await contentOn(story, node => node.type === 'definition')
        const set = await contentOn(story, node => node.type === 'set')
        const unset = await contentOn(story, node => node.type === 'unset')
        const play = await contentOn(story, node => node.type === 'play')

        expect(definition).toMatchObject({ kind: 'definition', text: definition.entryText })
        expect(set).toMatchObject({ kind: 'note', line: words.marker({ kind: words.markerKinds.set, text: set.entryText ?? '' }) })
        expect(unset).toMatchObject({ kind: 'note', line: unset.entryText })
        expect(play).toMatchObject({ kind: 'play', line: words.marker({ kind: words.markerKinds.play, text: play.entryText ?? '' }) })
    })

    it('shows a block with its branches\' pages and the paths ending inside, and a loop that never stops', async () => {
        const { board, nodes } = await storyboardOver(`${DOOR}[if: Door is Open]\nIn.\n[ending: In]\nLost.\n[else]\nOut.\n[end]\nAfter.\n[loop]\nAgain.\n[end]`)
        const blockOf = (type: 'condition' | 'loop') => {
            board.focusedId.value = required(nodes().find(node => node.type === type)).id
            return inspectorContent({ focusedEntry: board.focusedEntry.value, focusedBlock: board.focusedBlock.value, isEmptySlot: false }, wording)
        }
        const condition = blockOf('condition')

        expect(condition).toMatchObject({
            kind: 'condition',
            branches: [
                { line: words.branchPages({ branch: 'if Door is Open', pages: '2 pages' }) },
                { line: words.branchPages({ branch: 'else', pages: '1 page' }) },
            ],
            endingNote: words.someRoutesEndInside({ count: 1, total: 2 }),
            how: HOW,
        })
        expect(blockOf('loop')).toMatchObject({ kind: 'loop', isEndless: true, how: HOW })
    })

    it('says a branch is empty, or invites to select a card', () => {
        const nothing = { focusedEntry: null, focusedBlock: null }

        expect(inspectorContent({ ...nothing, isEmptySlot: true }, wording)).toEqual({ kind: 'note', line: words.emptyBranch })
        expect(inspectorContent({ ...nothing, isEmptySlot: false }, wording)).toEqual({ kind: 'note', line: words.selectACard })
    })
})

describe('story tree rows', () => {
    async function rowsOver(storyText: string, state: Partial<TreeState> = {}) {
        const storyboard = await storyboardOver(storyText)
        const { board } = storyboard
        const treeLabels: TreeLabels = labels

        await nextTick()
        const rows = treeRows(required(board.chapter.value).nodes, {
            entriesById: board.entriesById.value,
            state: { focusedId: null, selectedIds: new Set(), editingId: null, unreachableIds: new Set(), ...state },
            labels: treeLabels,
            words,
        })

        return { ...storyboard, rows }
    }

    it('numbers pages and choices as the storyboard does, with speakers, staging and options on one line', async () => {
        const { rows } = await rowsOver(`# One\n[bg: rooftop]\n— Ann: Hello [shake] there.\n${DOOR.slice('# One\n'.length)}[remember: Key]`)
        const [hello, page, choice, marker] = rows

        expect(hello).toMatchObject({ kind: 'page', number: '1', speaker: 'Ann', staging: 2 })
        expect(page).toMatchObject({ kind: 'page', number: '2', speaker: null, text: 'A.', staging: 0 })
        expect(choice).toMatchObject({ kind: 'choice', number: '3', speaker: words.choiceOf({ decision: 'Door' }), line: 'Open / Leave' })
        expect(marker).toMatchObject({ kind: 'marker', symbol: '✦' })
    })

    it('opens a block on its branches, headed by its condition, and a loop, each closed by its end entry', async () => {
        const { rows, nodes } = await rowsOver(`${DOOR}[if: Door is Open]\nIn.\n[else]\nOut.\n[end]\n[loop]\nAgain.\n[break]\n[end]`)
        const condition = required(nodes().find(node => node.type === 'condition'))
        const loop = required(nodes().find(node => node.type === 'loop'))

        expect(rows[2]).toMatchObject({
            kind: 'condition',
            id: condition.id,
            endId: `${condition.id}/end`,
            endText: '◆ end',
            branches: [
                { id: condition.id, header: '◆ if Door is Open', rows: [{ kind: 'page', text: 'In.' }], empty: null },
                { header: 'else', rows: [{ kind: 'page', text: 'Out.' }], empty: null },
            ],
        })
        expect(rows[3]).toMatchObject({
            kind: 'loop',
            id: loop.id,
            header: words.loopUntilBreak,
            endId: `${loop.id}/end`,
            endText: words.backToStart,
            rows: [{ kind: 'page', text: 'Again.' }, { kind: 'marker', symbol: '⤴' }],
            empty: null,
        })
    })

    it('says nothing is in a branch left empty', async () => {
        const { rows } = await rowsOver(`${DOOR}[if: Door is Open]\n[else]\nOut.\n[end]`)

        expect(rows[2]).toMatchObject({ kind: 'condition', branches: [{ rows: [], empty: words.nothing }, { empty: null }] })
    })

    it('marks entries focused, selected, open in the panel or never reached, and colours them by their branch', async () => {
        const story = `${DOOR}[if: Door is Open]\nIn.\n[ending: In]\n[else]\nOut.\n[ending: Out]\n[end]\nLost.`
        const first = await rowsOver(story)
        const lost = first.idOf('Lost.')
        const firstPage = first.idOf('A.')
        const { rows } = await rowsOver(story, { focusedId: lost, selectedIds: new Set([lost]), editingId: firstPage, unreachableIds: new Set([lost]) })

        expect(rows.at(-1)).toMatchObject({ classes: { focused: true, selected: true, editing: false, unreachable: true } })
        expect(rows[0]).toMatchObject({ colour: undefined, classes: { focused: false, selected: false, editing: true, unreachable: false } })
        const condition = rows[2]

        expect(condition?.kind === 'condition' && condition.branches.map(branch => branch.colour)).toEqual(['colour a', 'colour b'])
    })
})

describe('storyboard chapter notes', () => {
    it('says a chapter with no text yet in the language shown becomes its text there, by the language\'s name', async () => {
        const { board, context } = await storyboardOver('# One\nA.\n')
        const written = board.hollowNote.value

        context.chapters.value = context.chapters.value.map(chapter => ({ ...chapter, hollow: true }))
        context.language.value = 'fr'
        await nextTick()

        expect([written, board.hollowNote.value]).toEqual([null, words.hollowChapter({ language: 'French' })])
    })
})
