import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { required } from '@cyberdeck/core'
import { BRANCH_COLORS, branchColor, useStoryboardLabels } from '../../src/projects/storyboard/useStoryboardLabels'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { storyboardOver } from './storyboardHarness'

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

async function labelsOver(storyText: string) {
    const storyboard = await storyboardOver(storyText)
    const labels = inScope(() => useStoryboardLabels({
        project: storyboard.context.project,
        board: storyboard.board,
        locale: () => 'en',
        messages: () => storyboard.text,
    }))

    return { ...storyboard, labels }
}

describe('storyboard labels', () => {
    it('colours a branch by its last letter, in turn, and leaves the chapter\'s own list uncoloured', () => {
        expect(branchColor('')).toBeUndefined()
        expect(branchColor('a')).toBe(BRANCH_COLORS[0])
        expect(branchColor('ab')).toBe(BRANCH_COLORS[1])
        expect(branchColor('g')).toBe(BRANCH_COLORS[0])
    })

    it('names speakers, decisions and their values, with a question mark for those unknown', async () => {
        const { labels, context, nodes } = await labelsOver(STORY)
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

    it('words a block\'s condition as the story writes it', async () => {
        const { labels, nodes } = await labelsOver(STORY)
        const block = required(nodes().find(node => node.type === 'condition'))

        expect(labels.conditionText(required(block.branches[0]?.condition))).toBe('Door is Left')
    })

    it('lists the names the chapter uses, only those inside the block opened in the grid, the chapter\'s again in the tree', async () => {
        const { labels, board, nodes } = await labelsOver(STORY)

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
        const { labels, board, nodes, text } = await labelsOver(STORY)
        const chapterLabels = labels.toolbarLabels.value

        board.blockId.value = required(nodes().find(node => node.type === 'condition')).id
        await nextTick()
        expect([chapterLabels, labels.toolbarLabels.value]).toEqual([
            { documentKind: text.chapter, textViewNote: text.textViewChapter },
            { documentKind: text.chapter, textViewNote: text.textViewBlock },
        ])
    })
})
