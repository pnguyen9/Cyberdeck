import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { required } from '@cyberdeck/core'
import { BRANCH_COLORS, branchColor } from '../../src/projects/storyboard/useStoryboardLabels'
import { stopScopes } from '@cyberdeck/stage/testing'
import { storyboardOver } from './storyboardHarness'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const STORY = [
    '# One',
    '— Ann: Hello.',
    '[choice: Door]',
    '> Left = Left',
    '> Right = Right',
    '[if: Door is Left]',
    'Inside.',
    '[end]',
    '[remember: Key]',
    'After.',
].join('\n')

describe('storyboard labels', () => {
    it('colours a branch by its last letter, in turn, and leaves the chapter\'s own list uncoloured', () => {
        expect(branchColor('')).toBeUndefined()
        expect(branchColor('a')).toBe(BRANCH_COLORS[0])
        expect(branchColor('ab')).toBe(BRANCH_COLORS[1])
        expect(branchColor('g')).toBe(BRANCH_COLORS[0])
    })

    it('names speakers, decisions and their values, with a question mark for those unknown', async () => {
        const { labels, context, nodes } = await storyboardOver(STORY)
        const page = required(nodes().find(node => node.type === 'page' && node.text === 'Hello.'))
        const choice = required(nodes().find(node => node.type === 'choice'))
        const decision = required(context.project.value.decisions[0])

        expect(page.type === 'page' && labels.speakerName(page.speakerId)).toBe('Ann')
        expect(labels.speakerName(null)).toBeNull()
        expect(labels.speakerName('nobody')).toBeNull()
        expect(labels.decisionName(choice.decisionId)).toBe('Door')
        expect(labels.decisionName('nothing')).toBe('?')
        expect(labels.valueName(decision.id, required(decision.values[1]).id)).toBe('Right')
        expect(labels.valueName(decision.id, 'nothing')).toBe('?')
    })

    it('draws a walk’s dungeon small: rock as the ground, floor, a door, marks by letter, its way out and its start', async () => {
        const { labels, nodes } = await storyboardOver([
            '[dungeon: Cellar]',
            '# # # # #',
            '# S . + #',
            '# R # D #',
            '[end]',
            '[at R: play Rats]',
            '[at D: way out = Drain]',
            '# One',
            '[walk: Cellar from S facing east]',
            'Out.',
            '# Scene: Rats',
            'Rats.',
        ].join('\n'))
        const walk = required(nodes().find(node => node.type === 'walk'))
        const drawn = required(labels.walkMapOf(walk))

        expect(drawn.dungeon).toBe('Cellar')
        expect([drawn.map.columns, drawn.map.rows]).toEqual([5, 3])
        expect(drawn.map.squares.map(square => [square.column, square.row, square.kind, square.letter, square.isStart])).toEqual([
            [1, 1, 'mark', 'S', true],
            [2, 1, 'floor', null, false],
            [3, 1, 'door', null, false],
            [1, 2, 'mark', 'R', false],
            [3, 2, 'wayOut', 'D', false],
        ])
        expect(labels.walkMapOf({ ...walk, dungeonId: 'gone' })).toBeNull()
        expect(labels.namesInView.value.map(entry => [entry.kind, entry.name, entry.usesText])).toEqual([
            ['decision', 'Cellar', 'given Drain'],
            ['dungeon', 'Cellar', 'walked'],
        ])
    })

    it('words a block\'s condition as the story writes it', async () => {
        const { labels, nodes } = await storyboardOver(STORY)
        const block = required(nodes().find(node => node.type === 'condition'))

        expect(labels.conditionText(required(block.branches[0]?.condition))).toBe('Door is Left')
    })

    it('lists the names the chapter uses, only those inside the block opened in the grid, the chapter\'s again in the tree', async () => {
        const { labels, board, nodes } = await storyboardOver(STORY)

        expect(labels.namesInView.value.map(entry => [entry.kind, entry.name, entry.usesText])).toEqual([
            ['decision', 'Door', 'given Left, Right · tested Left'],
            ['memory', 'Key', 'memory · remembered'],
        ])

        board.blockId.value = required(nodes().find(node => node.type === 'condition')).id
        await nextTick()
        expect(labels.namesInView.value.map(entry => [entry.name, entry.usesText])).toEqual([['Door', 'tested Left']])

        board.view.value = 'tree'
        expect(labels.namesInView.value.map(entry => entry.name)).toEqual(['Door', 'Key'])
    })

    it('words the toolbar: a chapter shown, and the text view holding the chapter or the block opened', async () => {
        const { labels, board, nodes, text } = await storyboardOver(STORY)
        const chapterLabels = labels.toolbarLabels.value

        board.blockId.value = required(nodes().find(node => node.type === 'condition')).id
        await nextTick()
        expect([chapterLabels, labels.toolbarLabels.value]).toMatchObject([
            { documentKind: text.chapter, textViewNote: text.textViewChapter },
            { documentKind: text.chapter, textViewNote: text.textViewBlock },
        ])
    })

    it('titles the chapters and scenes the toolbar\'s picker offers, an untitled chapter named so', async () => {
        const { labels, context, common } = await storyboardOver('# One\nA.\n[play: Caught]\n# Scene: Caught\nStop.')

        context.chapters.value = [...context.chapters.value, { ...required(context.chapters.value[0]), id: 'untitled', title: null }]
        expect(labels.toolbarLabels.value.chapters.map(choice => choice.title)).toEqual(['One', common.untitledChapter])
        expect(labels.toolbarLabels.value.scenes.map(choice => choice.title)).toEqual(['Caught'])
    })

    it('gives each card of the grid its words, the path its block titles, and the add button its place', async () => {
        const { labels, board, nodes, text } = await storyboardOver(STORY)
        const faces = (board.level.value?.lanes ?? []).flatMap(lane => lane.elements).map(labels.cardFaceOf)

        expect(faces.map(face => face.kind)).toEqual(['page', 'choice', 'open', 'marker', 'page'])
        expect(faces[0]).toMatchObject({ kind: 'page', speaker: 'Ann', text: 'Hello.' })
        expect(faces[1]).toMatchObject({ kind: 'choice', heading: text.choiceOf({ decision: 'Door' }) })
        expect(labels.addPageText.value).toBe(text.addPageAfter)

        board.blockId.value = required(nodes().find(node => node.type === 'condition')).id
        await nextTick()
        expect(board.level.value?.path.map(labels.pathTitleOf)).toEqual([text.block({ condition: 'if Door is Left' })])
    })

    it('titles each name in view with its way to the Index, in the language shown', async () => {
        const { labels, shownLocale } = await storyboardOver(STORY)
        const titlesIn = (locale: 'en' | 'fr') => {
            const { storyboard, index } = messagesIn(locale)

            return [index.kindLabels.decision, index.kindLabels.memory].map(kind => storyboard.everyPlaceInIndex({ kind }))
        }
        const english = labels.namesInView.value.map(entry => entry.indexTitle)

        shownLocale.value = 'fr'
        expect([english, labels.namesInView.value.map(entry => entry.indexTitle)]).toEqual([titlesIn('en'), titlesIn('fr')])
    })

    it('words the panel for the card in focus, and invites to select one when none is', async () => {
        const { labels, board, idOf, text } = await storyboardOver(STORY)

        board.focusedId.value = idOf('Hello.')
        expect(labels.panelContent.value).toMatchObject({ kind: 'page', heading: text.pageHeading({ number: '1', kind: 'dialogue' }), speaker: 'Ann' })
        board.focusedId.value = null
        expect(labels.panelContent.value).toEqual({ kind: 'note', line: text.selectACard })
    })

    it('draws the chapter as the tree, marking the card in focus and the one open in the panel', async () => {
        const { labels, board, editing, idOf } = await storyboardOver(STORY)

        board.view.value = 'tree'
        board.focusedId.value = idOf('After.')
        editing.startEditing(required(board.focusedEntry.value))
        await nextTick()
        const rows = labels.chapterTree.value

        expect(rows.map(row => row.kind)).toEqual(['page', 'choice', 'condition', 'marker', 'page'])
        expect(rows.at(-1)).toMatchObject({ kind: 'page', text: 'After.', classes: { focused: true, editing: true } })
        expect(rows[2]?.kind === 'condition' && rows[2].branches[0]?.rows).toMatchObject([{ kind: 'page', text: 'Inside.' }])
    })
})
