import { countingEnvironment, applyImport, createProject, previewImport, required } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { boxTexts, layOutStoryGraph, type GraphWords } from '../../src/projects/storyGraph'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const WORDS: GraphWords = {
    pages: count => `${String(count)} pages`,
    untitledChapter: 'Untitled',
    scene: title => `Scene: ${title}`,
    onlyIf: condition => `only if ${condition}`,
    loop: 'loop',
    outOfTheLoop: 'out of the loop',
    otherwise: 'else',
    elseIf: condition => `else if ${condition}`,
    ifCondition: condition => `if ${condition}`,
    choice: decision => `Choice: ${decision}`,
    walk: dungeon => `Walk: ${dungeon}`,
    wayOut: value => `way out = ${value}`,
}

function graphOf(text: string) {
    const environment = countingEnvironment()
    const project = createProject({ name: 'Graph', locale: 'en' }, environment)
    const preview = previewImport(text, project, layout)

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    const applied = applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment)
    const byId = new Map(applied.chapters.map(chapter => [chapter.id, chapter]))
    const ordered = (ids: string[]) => ids.map(id => required(byId.get(id)))

    return layOutStoryGraph(applied.project, ordered(applied.project.chapterOrder), ordered(applied.project.sceneOrder), WORDS)
}

describe('the graph of the story', () => {
    it('forks a block into its branches side by side, and goes round it when it has no [else]', () => {
        const graph = graphOf(
            '# One\nA.\n[choice: Door]\n> Open\n> Leave\n[if: Door is A]\nInside.\n[ending: In]\n[else if: Door is B]\nOutside.\n[end]\nAfter.',
        )

        expect(graph.boxes.map(box => `${box.kind} ${box.label}`)).toEqual([
            'chapter One',
            'pages 1 pages',
            'choice Choice: Door',
            'fork if Door is A',
            'branch if Door is A',
            'pages 1 pages',
            'ending ★ In',
            'branch else if Door is B',
            'pages 1 pages',
            'pages 1 pages',
        ])
        const [first, second] = graph.boxes.filter(box => box.kind === 'branch')

        expect(required(first).y).toBe(required(second).y)
        expect(required(first).x).toBeLessThan(required(second).x)
        // Into each branch, out of the one that does not end, and round the block: no [else].
        const fork = required(graph.boxes.find(box => box.kind === 'fork'))

        expect(graph.edges.filter(edge => required(edge.points[0]).y === fork.y + fork.height)).toHaveLength(3)
    })

    it('sets scenes apart, linked to each play that calls them', () => {
        const graph = graphOf('# One\n[play: Caught]\nAfter.\n# Scene: Caught\nStop.\n[ending: Caught]')
        const scene = required(graph.boxes.find(box => box.kind === 'scene'))
        const play = required(graph.boxes.find(box => box.kind === 'play'))

        expect(play.label).toBe('▷ Scene: Caught')
        expect(scene.x).toBeGreaterThan(play.x + play.width)
        expect(graph.edges.filter(edge => edge.kind === 'play')).toHaveLength(1)
    })

    it('forks a walk into its ways out, always taking one, and links it to the scenes its marks play', () => {
        const graph = graphOf([
            '[dungeon: Cellar]',
            '# # # # #',
            '# S . R #',
            '# D # T #',
            '[end]',
            '[at R: play Rats, once]',
            '[at D: way out = Drain]',
            '[at T: way out = Trapdoor]',
            '# One',
            '[walk: Cellar from S facing east]',
            'After.',
            '# Scene: Rats',
            'Rats.',
        ].join('\n'))

        expect(graph.boxes.map(box => `${box.kind} ${box.label}`)).toEqual([
            'chapter One',
            'walk Walk: Cellar',
            'wayOut way out = Drain',
            'wayOut way out = Trapdoor',
            'pages 1 pages',
            'scene Scene: Rats',
            'pages 1 pages',
        ])
        const walk = required(graph.boxes.find(box => box.kind === 'walk'))
        const scene = required(graph.boxes.find(box => box.kind === 'scene'))

        // Into each way out, and none round them: a walk is left by one of its ways out.
        expect(graph.edges.filter(edge => required(edge.points[0]).y === walk.y + walk.height)).toHaveLength(2)
        expect(graph.edges.filter(edge => edge.kind === 'play')).toEqual([
            { kind: 'play', points: [{ x: walk.x + walk.width, y: walk.y + walk.height / 2 }, { x: scene.x, y: scene.y + scene.height / 2 }] },
        ])
    })

    it('writes a box\'s label inside its top left corner, and its lines one under the other below it', () => {
        expect(boxTexts({ x: 100, y: 50, label: 'One', lines: ['A', 'B'] })).toEqual({
            label: { text: 'One', x: 112, y: 72 },
            lines: [{ text: 'A', x: 112, y: 90 }, { text: 'B', x: 112, y: 108 }],
        })
    })
})
