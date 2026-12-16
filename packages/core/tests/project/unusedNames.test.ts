import { describe, expect, it } from 'vitest'
import { unusedNames, withoutNames } from '../../src/index'
import { storyFromText } from '../runtime/storyFromText'

describe('names nothing uses any more', () => {
    it('are those of the stage and those made by use, never what the author declared', () => {
        const story = storyFromText([
            '[decision: Mood = Calm | Angry]',
            '[counter: Trust]',
            '[enter: Marie smile]',
            '[choice: Answer]',
            '> Yes',
            '> No',
            'Hello.',
        ])
        const project = {
            ...story.project,
            characters: [
                ...story.project.characters,
                { id: 'jules', name: 'Jules', expressions: [], drawnFacing: 'left' as const },
                { id: 'ana', name: 'Ana', expressions: [], drawnFacing: null, nameColor: '#ff8800' },
            ],
            music: [{ id: 'calm', name: 'calm', assetId: null }],
        }
        // The story without its choice and its entrance: what they named is no longer used.
        const bare = story.chapters.map(chapter => ({
            ...chapter,
            nodes: chapter.nodes.filter(node => node.type === 'page' && node.commandsBefore.length === 0),
        }))
        const unused = unusedNames(project, bare)

        expect(unused.map(name => `${name.kind} ${name.name}${name.isKept ? ' (kept)' : ''}`)).toEqual([
            'music calm',
            'character Marie',
            'character Jules (kept)',
            'character Ana (kept)',
            'decision Answer',
        ])
        const cleaned = withoutNames(project, unused.filter(name => !name.isKept))

        expect([
            cleaned.music,
            cleaned.characters.map(character => character.name),
            cleaned.decisions.map(decision => decision.name),
            cleaned.counters.map(counter => counter.name),
        ]).toEqual([[], ['Jules', 'Ana'], ['Mood'], ['Trust']])
    })

    it('leave out what pages, stage nodes and grids name, inside conditions too, and every picture of a grid\'s character', () => {
        const story = storyFromText([
            '[decision: Answer = Yes | No]',
            '[background: Park]',
            'Hello [music: calm] there.',
            '[enter: Marie smile]',
            '[sound: bell]',
            '[if: Answer is Yes]',
            '[enter: Jules grin]',
            '[end]',
            '[list: Shown = 2 × back]',
            '[choice: Cell grid 2 × 1 from Shown with tile]',
            'End.',
            '[illustration: map]',
        ])
        const project = {
            ...story.project,
            characters: story.project.characters.map(character => character.name === 'tile'
                ? { ...character, expressions: [...character.expressions, { id: 'open', name: 'open', assetId: null }] }
                : character),
            backgrounds: [...story.project.backgrounds, { id: 'beach', name: 'Beach', assetId: null }],
        }
        const listed = (names: ReturnType<typeof unusedNames>) => names.map(name => `${name.kind} ${name.name}`)

        expect(listed(unusedNames(project, story.chapters))).toEqual(['background Beach'])
        // Without its grid, the tile, its pictures and the counter it fills are used by nothing.
        const withoutGrid = story.chapters.map(chapter => ({ ...chapter, nodes: chapter.nodes.filter(node => node.type !== 'grid') }))

        expect(listed(unusedNames(project, withoutGrid))).toEqual(['background Beach', 'character tile', 'counter Cell'])
    })
})
