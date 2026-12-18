import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cyclesIn, folderGraphOf, folderNodeOf } from './importGraph.mjs'

const graphOf = (edges) => new Map(Object.entries(edges).map(([node, targets]) => [node, new Set(targets)]))

describe('cyclesIn', () => {
    it('finds nothing in a graph that imports one way', () => {
        assert.deepEqual(cyclesIn(graphOf({ first: ['second', 'third'], second: ['third'], third: [] })), [])
    })

    it('finds each loop once, with every node in it', () => {
        const graph = graphOf({ first: ['second'], second: ['third'], third: ['first', 'fourth'], fourth: ['fifth'], fifth: ['fourth'] })

        assert.deepEqual(cyclesIn(graph).sort(), [['fifth', 'fourth'], ['first', 'second', 'third']])
    })

    it('counts a node that imports itself', () => {
        assert.deepEqual(cyclesIn(graphOf({ lonely: ['lonely'] })), [['lonely']])
    })
})

describe('folderNodeOf', () => {
    const sourceRoots = ['packages/core/src']

    it('gives a file in a folder its folder', () => {
        assert.equal(folderNodeOf('packages/core/src/format/storyFormat.ts', sourceRoots), 'packages/core/src/format')
        assert.equal(folderNodeOf('packages/core/src/format/nested/file.ts', sourceRoots), 'packages/core/src/format/nested')
    })

    it('keeps a loose file of a source root as a node of its own', () => {
        assert.equal(folderNodeOf('packages/core/src/index.ts', sourceRoots), 'packages/core/src/index.ts')
    })
})

describe('folderGraphOf', () => {
    const folderOf = (file) => folderNodeOf(file, ['src'])

    it('joins the files of a folder and leaves out imports inside it', () => {
        const fileGraph = graphOf({
            'src/lower/first.ts': ['src/lower/second.ts'],
            'src/lower/second.ts': [],
            'src/upper/third.ts': ['src/lower/first.ts', 'src/upper/fourth.ts'],
            'src/upper/fourth.ts': [],
        })

        assert.deepEqual(folderGraphOf(fileGraph, folderOf), graphOf({ 'src/lower': [], 'src/upper': ['src/lower'] }))
    })

    it('finds a folder loop that no file loop shows', () => {
        const fileGraph = graphOf({
            'src/lower/first.ts': ['src/upper/third.ts'],
            'src/lower/second.ts': [],
            'src/upper/third.ts': [],
            'src/upper/fourth.ts': ['src/lower/second.ts'],
        })

        assert.deepEqual(cyclesIn(fileGraph), [])
        assert.deepEqual(cyclesIn(folderGraphOf(fileGraph, folderOf)), [['src/lower', 'src/upper']])
    })
})
