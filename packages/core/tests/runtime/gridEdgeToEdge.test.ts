import { describe, expect, it } from 'vitest'
import { exportText, playerFormatVersion } from '../../src/index'
import { storyFromText } from './storyFromText'

describe('a grid edge to edge', () => {
    it('is kept, written back, and needs Datajack 3.13', () => {
        const story = storyFromText([
            '[list: Shown = a | b | c | d]',
            '[choice: Cell grid 2 × 2 from Shown, edge to edge, marking Flag]',
            'Done.',
        ])
        const grids = story.chapters.flatMap(chapter => chapter.nodes).filter(node => node.type === 'grid')

        expect(grids.map(grid => grid.edgeToEdge)).toEqual([true])
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(written).toContain('[choice: Cell grid 2 × 2 from Shown, edge to edge, marking Flag]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('is not, without the words, and needs no newer Datajack', () => {
        const story = storyFromText(['[list: Shown = a | b]', '[choice: Cell grid 2 × 1 from Shown]', 'Done.'])
        const grids = story.chapters.flatMap(chapter => chapter.nodes).filter(node => node.type === 'grid')

        expect(grids.map(grid => grid.edgeToEdge)).toEqual([undefined])
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.0')
    })
})
