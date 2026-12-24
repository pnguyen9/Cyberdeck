import { describe, expect, it } from 'vitest'
import { exportText, parseSave, playerFormatVersion, stateFromSave, StoryRuntime, toSave } from '../../src/index'
import { partyInOrder } from '../../src/runtime/partyOrder'
import { required } from '../../src/shared/required'
import { storyFromText } from './storyFromText'

function playedTo(runtime: StoryRuntime, text: string) {
    for (let guard = 0; guard < 50; guard++) {
        const step = runtime.snapshot.step

        if (step.type === 'page' && step.page.text === text) {
            return
        }
        runtime.next()
    }
    throw new Error(`Never reached ${text}`)
}

function savedAndResumed(story: ReturnType<typeof storyFromText>, runtime: StoryRuntime) {
    const save = required(parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-22T00:00:00.000Z')))))
    const resumed = new StoryRuntime(story)

    resumed.restoreState(stateFromSave(story, save, () => 0))
    return { save, resumed }
}

const PARTY_GAUGE = [
    '[counter: XP = 4]',
    '[party: Wren, Bryn]',
    '[gauge: XP / 15 blue numbers on the party = Level 1]',
    'Experience shared.',
]

describe('a gauge on the party', () => {
    it('belongs to no card nor corner, is kept by saves, written back as typed and needs Datajack 3.16', () => {
        const story = storyFromText(PARTY_GAUGE)
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Experience shared.')
        expect(runtime.gaugesShown().map(gauge => [gauge.label, gauge.onParty, gauge.characterId, gauge.numbers])).toEqual([
            ['Level 1', true, null, { held: '4', maximum: '15' }],
        ])
        const { save, resumed } = savedAndResumed(story, runtime)

        expect(save.stage.gauges?.[0]?.onParty).toBe(true)
        expect(resumed.gaugesShown()[0]?.onParty).toBe(true)
        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[gauge: XP / 15 blue numbers on the party = Level 1]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.16')
    })
})

describe('a list given the members of the party', () => {
    const story = storyFromText([
        '[list: Marching]',
        '[party: Wren, Bryn hurt, Garran]',
        'Before.',
        '[sort: Marching = members of the party]',
        'After.',
    ])
    const marching = (runtime: StoryRuntime) => runtime.snapshot.lists?.[required(story.project.lists?.[0]).id]
    const idOf = (name: string) => required(story.project.characters.find(character => character.name === name)).id

    it('holds their names in the order written, then in the one the player set', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'After.')
        expect(marching(runtime)).toEqual(['Wren', 'Bryn', 'Garran'])
        const reordered = new StoryRuntime(story)

        reordered.start(0)
        playedTo(reordered, 'Before.')
        reordered.change({ type: 'partyOrder', characterIds: ['Garran', 'Wren', 'Bryn'].map(idOf) })
        playedTo(reordered, 'After.')
        expect(marching(reordered)).toEqual(['Garran', 'Wren', 'Bryn'])
    })

    it('is written back as typed and needs Datajack 3.17', () => {
        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[sort: Marching = members of the party]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.17')
    })
})

describe('the party in the order the player set', () => {
    const story = storyFromText([
        '[party: Wren, Bryn, Garran]',
        'Three.',
        '[party: Wren, Bryn, Garran, Corin]',
        'Corin joins.',
    ])
    const idOf = (name: string) => required(story.project.characters.find(character => character.name === name)).id
    const nameOf = (characterId: string) => story.project.characters.find(character => character.id === characterId)?.name
    const namesOf = (runtime: StoryRuntime) => runtime.snapshot.stage.party.map(member => nameOf(member.characterId))

    it('follows the order written while the player sets none', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Corin joins.')
        expect(namesOf(runtime)).toEqual(['Wren', 'Bryn', 'Garran', 'Corin'])
    })

    it('shows at once, keeps through the parties set after, a member joining last, through going back and saves', () => {
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Three.')
        runtime.change({ type: 'partyOrder', characterIds: ['Garran', 'Wren', 'Bryn'].map(idOf) })
        expect(namesOf(runtime)).toEqual(['Garran', 'Wren', 'Bryn'])
        playedTo(runtime, 'Corin joins.')
        expect(namesOf(runtime)).toEqual(['Garran', 'Wren', 'Bryn', 'Corin'])

        runtime.change({ type: 'partyOrder', characterIds: ['Corin', 'Garran', 'Wren', 'Bryn'].map(idOf) })
        runtime.back()
        expect(runtime.snapshot.step.type === 'page' && runtime.snapshot.step.page.text).toBe('Three.')
        expect(namesOf(runtime)).toEqual(['Garran', 'Wren', 'Bryn'])
        runtime.next()
        expect(namesOf(runtime)).toEqual(['Corin', 'Garran', 'Wren', 'Bryn'])

        const { save, resumed } = savedAndResumed(story, runtime)

        expect(save.stage.partyOrder).toEqual(['Corin', 'Garran', 'Wren', 'Bryn'])
        expect(namesOf(resumed)).toEqual(['Corin', 'Garran', 'Wren', 'Bryn'])
        expect(resumed.snapshot.stage.partyOrder).toEqual(runtime.snapshot.stage.partyOrder)
        expect(parseSave({ ...JSON.parse(JSON.stringify(save)), stage: { ...save.stage, partyOrder: 'Corin' } })).toBeNull()
    })

    it('puts the members the order names first, in its order, the others after as given', () => {
        const members = ['a', 'b', 'c', 'd'].map(characterId => ({ characterId }))

        expect(partyInOrder(members, undefined)).toBe(members)
        expect(partyInOrder(members, ['c', 'x', 'a']).map(member => member.characterId)).toEqual(['c', 'a', 'b', 'd'])
    })
})
