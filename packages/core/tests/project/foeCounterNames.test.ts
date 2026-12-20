import { describe, expect, it } from 'vitest'
import { foeCounterNames, indexNames, nameWarnings } from '../../src/index'
import { required } from '../../src/shared/required'
import { storyFromText } from '../runtime/storyFromText'

const FIGHT = [
    '[stats: Rat has HP 12, Speed 4]',
    '[stats: Moth has hp 5]',
    '[decision: Kind = Rat | Moth]',
    '[set: Kind = Rat]',
    '[foes: add {Kind}]',
    '[choice: Aim on foes]',
    '> Run = Run [cancel]',
    '[add: HP of {Aim} -3]',
    '[flash: red on {Aim}]',
    '[foes: remove {Aim}]',
    '[add: HP of Rat -1]',
]

describe('the counters of foe cards', () => {
    const story = storyFromText(FIGHT)

    it('names each stat of each kind\'s cards, and of the card each decision picked on the foes names', () => {
        expect(foeCounterNames(story.project, story.chapters)).toEqual([
            'HP of Rat', 'HP of Rat A', 'HP of Rat B', 'HP of Rat C',
            'Speed of Rat', 'Speed of Rat A', 'Speed of Rat B', 'Speed of Rat C',
            'hp of Moth', 'hp of Moth A', 'hp of Moth B', 'hp of Moth C',
            'HP of {Aim}', 'Speed of {Aim}',
        ])
    })

    it('reads a decision naming a card or a foe brought in, which no warning then calls given and never tested', () => {
        const index = indexNames(story.project, story.chapters)
        const usesOf = (name: string) => required(index.find(entry => entry.kind === 'decision' && entry.name === name)).uses.map(use => use.role)

        // The effect and the removal make one stage node: one place.
        expect(usesOf('Aim')).toEqual(['chosen', 'shown', 'shown'])
        expect(usesOf('Kind')).toEqual(['declared', 'set', 'shown'])
        expect(nameWarnings(index, story.project, { unreachableIds: new Set() }).map(warning => warning.name.name)).not.toContain('Aim')
    })
})
