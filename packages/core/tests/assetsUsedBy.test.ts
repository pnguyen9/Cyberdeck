import { describe, expect, it } from 'vitest'
import { assetsUsedBy, type Character } from '../src/index'
import { storyFromText } from './runtime/storyFromText'

describe('the assets a game carries', () => {
    it('are those its pages, stage nodes and grids show, inside conditions too, borrowed pictures included', () => {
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
        const project = story.project
        const lender: Character = { id: 'lender', name: 'lender', expressions: [{ id: 'lent', name: 'open', assetId: 'file-lent' }], drawnFacing: null }
        // Every entry given a file named after it; the tile, borrowing the lender's pictures, also has one it never names.
        const characters = project.characters.map(character => ({
            ...character,
            expressions: [
                ...character.expressions.map(expression => ({ ...expression, assetId: `file-${expression.name}` })),
                ...character.name === 'tile' ? [{ id: 'open', name: 'open', assetId: null }] : [],
            ],
            ...character.name === 'tile' ? { picturesFrom: lender.id } : {},
        }))
        const withFiles = <Entry extends { name: string }>(entries: Entry[]) => entries.map(entry => ({ ...entry, assetId: `file-${entry.name}` }))
        const withAssets = {
            ...project,
            characters: [...characters, lender],
            backgrounds: withFiles(project.backgrounds),
            music: withFiles(project.music),
            sounds: withFiles(project.sounds),
            illustrations: withFiles(project.illustrations),
        }

        expect([...assetsUsedBy(withAssets, story.chapters)].sort()).toEqual([
            'file-Park',
            'file-back',
            'file-bell',
            'file-calm',
            'file-grin',
            'file-lent',
            'file-map',
            'file-smile',
        ])
    })
})
