import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    exportText,
    importText,
    parseSave,
    playerFormatVersion,
    stateFromSave,
    StoryRuntime,
    toSave,
} from '../../src/index'
import { storyFromText } from './storyFromText'
import { monospaceLayout } from '../monospaceLayout'
import { required } from '../../src/shared/required'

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

function problemsOf(lines: string[]) {
    const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...imported.problems, ...checkReferences(imported)].map(problem => [problem.severity, problem.code, problem.subject])
}

const SORTED = [
    '[list: Names = Bryn | Ash | Gloop | Wren]',
    '[list: Speed = 7 | 4 | 5 | 7]',
    '[list: Turns]',
    '[sort: Turns = places of Speed, highest first]',
    'Fastest first.',
    '[sort: Turns = places of Speed lowest first]',
    'Slowest first.',
]

describe('the sort', () => {
    it('gives a list the places of another, by the numbers they hold, the same numbers keeping their order', () => {
        const story = storyFromText(SORTED)
        const runtime = new StoryRuntime(story)
        const turns = () => runtime.snapshot.lists?.[required(story.project.lists?.find(list => list.name === 'Turns')).id]

        runtime.start(0)
        playedTo(runtime, 'Fastest first.')
        expect(turns()).toEqual(['1', '4', '3', '2'])
        playedTo(runtime, 'Slowest first.')
        expect(turns()).toEqual(['2', '3', '1', '4'])
    })

    it('is written back as typed, needs Datajack 3.13, and reports what it cannot read', () => {
        const story = storyFromText(SORTED)
        const exported = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(exported).toContain('[sort: Turns = places of Speed, highest first]')
        expect(exported).toContain('[sort: Turns = places of Speed, lowest first]')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
        expect(problemsOf(['[list: Turns]', '[sort: Turns = Speed]', '[sort: Turns = places of Speed, highest first]', 'Text.'])).toEqual([
            ['error', 'invalidSort', 'Turns = Speed'],
            ['error', 'unknownList', 'Speed'],
        ])
    })
})

const PARTY = [
    '[counter: Bryn HP = 30]',
    '[party: Bryn, Ash hurt]',
    '[gauge: Bryn HP / 30 green numbers on Bryn = HP]',
    '[enter: Wisp right]',
    '[frame: Gilded on Wisp]',
    '[overlay: Haze behind Wisp]',
    'The party meets a wisp.',
    '[shake: strong Bryn]',
    '[flash: red on Wisp]',
    '[Bryn: hurt]',
    '[overlay: none on Wisp]',
    'Struck.',
    '[party: none]',
    '[frame: none on Wisp]',
    'Alone.',
]

describe('the party, frames and overlays', () => {
    it('show on the stage until taken away, follow a member\'s picture, and are kept by saves', () => {
        const story = storyFromText(PARTY)
        const runtime = new StoryRuntime(story)
        const named = (characterId: string | undefined) => story.project.characters.find(character => character.id === characterId)?.name
        const pictureName = (picture: { characterId: string; expressionId: string } | undefined) => {
            const character = story.project.characters.find(candidate => candidate.id === picture?.characterId)

            return `${character?.name ?? '?'} ${character?.expressions.find(expression => expression.id === picture?.expressionId)?.name ?? '?'}`
        }
        const wispId = required(story.project.characters.find(character => character.name === 'Wisp')).id

        runtime.start(0)
        playedTo(runtime, 'The party meets a wisp.')
        expect(runtime.snapshot.stage.party.map(pictureName)).toEqual(['Bryn normal', 'Ash hurt'])
        expect(pictureName(runtime.snapshot.stage.layers[wispId]?.frame)).toBe('Gilded normal')
        expect(runtime.snapshot.stage.layers[wispId]?.overlays?.[0]?.behind).toBe(true)
        expect(runtime.gaugesShown().map(gauge => [gauge.label, named(gauge.characterId ?? undefined)])).toEqual([['HP', 'Bryn']])

        playedTo(runtime, 'Struck.')
        expect(runtime.snapshot.stage.party.map(pictureName)).toEqual(['Bryn hurt', 'Ash hurt'])
        expect(runtime.snapshot.stage.layers[wispId]?.overlays).toBeUndefined()

        const save = parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-19T00:00:00.000Z'))))

        expect(save?.stage.party).toEqual([{ character: 'Bryn', expression: 'hurt' }, { character: 'Ash', expression: 'hurt' }])
        expect(save?.stage.layers).toEqual({ Wisp: { frame: { character: 'Gilded', expression: 'normal' } } })
        expect(save?.stage.gauges?.[0]?.on).toBe('Bryn')
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, required(save), () => 0))
        expect(resumed.snapshot.stage.party).toEqual(runtime.snapshot.stage.party)
        expect(resumed.snapshot.stage.layers).toEqual(runtime.snapshot.stage.layers)
        expect(resumed.gaugesShown()[0]?.characterId).toBe(runtime.gaugesShown()[0]?.characterId)

        playedTo(runtime, 'Alone.')
        expect(runtime.snapshot.stage.party).toEqual([])
        expect(runtime.snapshot.stage.layers).toEqual({})
    })

    it('are written back as typed and need Datajack 3.13', () => {
        const story = storyFromText(PARTY)
        const exported = exportText(story.project, story.chapters, { declareDecisions: true })

        for (const line of [
            '[party: Bryn, Ash hurt]',
            '[gauge: Bryn HP / 30 green numbers on Bryn = HP]',
            '[frame: Gilded on Wisp]',
            '[overlay: Haze behind Wisp]',
            '[shake: strong on Bryn]',
            '[flash: red on Wisp]',
            '[overlay: none on Wisp]',
            '[party: none]',
        ]) {
            expect(exported).toContain(line)
        }
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
        expect(playerFormatVersion(storyFromText(['[shake: strong]', 'Text.']).project, storyFromText(['[shake: strong]', 'Text.']).chapters))
            .not.toBe('3.13')
    })

    it('take several overlays at once, each added over the others and taken away alone, kept by saves', () => {
        const lines = [
            '[enter: Wisp right]',
            '[overlay: Shell on Wisp]',
            '[overlay: add Flames on Wisp]',
            '[overlay: add Haze behind Wisp]',
            '[overlay: add Shell on Wisp]',
            'Three at once.',
            '[overlay: remove Flames on Wisp]',
            '[overlay: remove Sparkles on Wisp]',
            'Two left.',
            '[overlay: Sparkles on Wisp]',
            'One in place of all.',
            '[overlay: add Haze on Wisp]',
            '[overlay: none on Wisp]',
            'None.',
        ]
        const story = storyFromText(lines)
        const runtime = new StoryRuntime(story)
        const exported = exportText(story.project, story.chapters, { declareDecisions: true })
        const wispId = required(story.project.characters.find(character => character.name === 'Wisp')).id
        const overlaysOf = (played: StoryRuntime) => (played.snapshot.stage.layers[wispId]?.overlays ?? []).map(({ picture, behind }) =>
            `${story.project.characters.find(character => character.id === picture.characterId)?.name ?? '?'}${behind ? ' behind' : ''}`)

        for (const line of lines) {
            expect(exported).toContain(line)
        }
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.20')
        runtime.start(0)
        playedTo(runtime, 'Three at once.')
        expect(overlaysOf(runtime)).toEqual(['Shell', 'Flames', 'Haze behind'])

        const save = parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-28T00:00:00.000Z'))))
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, required(save), () => 0))
        expect(overlaysOf(resumed)).toEqual(['Shell', 'Flames', 'Haze behind'])

        playedTo(runtime, 'Two left.')
        expect(overlaysOf(runtime)).toEqual(['Shell', 'Haze behind'])
        playedTo(runtime, 'One in place of all.')
        expect(overlaysOf(runtime)).toEqual(['Sparkles'])
        playedTo(runtime, 'None.')
        expect(runtime.snapshot.stage.layers).toEqual({})
    })

    it('read an overlay picture named Add or Remove as a picture, and refuse to add none', () => {
        const story = storyFromText(['[enter: Wisp right]', '[overlay: Add on Wisp]', 'Text.'])

        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[overlay: Add on Wisp]')
        expect(problemsOf(['[enter: Wisp right]', '[overlay: add none on Wisp]', 'Text.']).map(problem => problem[1])).toEqual(['invalidStageDirective'])
    })

    it('put the row along the top edge when told, written back as typed, kept by saves until another party', () => {
        const story = storyFromText([
            '[party: Bryn, Ash hurt at the top]',
            'At the top.',
            '[party: Wren, at the top]',
            'Wren alone.',
            '[party: Bryn]',
            'Along the bottom.',
        ])
        const runtime = new StoryRuntime(story)
        const exported = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(exported).toContain('[party: Bryn, Ash hurt at the top]')
        expect(exported).toContain('[party: Wren at the top]')
        expect(story.project.characters.map(character => character.name)).toEqual(['Bryn', 'Ash', 'Wren'])
        runtime.start(0)
        playedTo(runtime, 'At the top.')
        expect(runtime.snapshot.stage.partyAtTop).toBe(true)
        const save = parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-19T00:00:00.000Z'))))
        const resumed = new StoryRuntime(story)

        expect(save?.stage.partyAtTop).toBe(true)
        resumed.restoreState(stateFromSave(story, required(save), () => 0))
        expect(resumed.snapshot.stage.partyAtTop).toBe(true)
        playedTo(runtime, 'Wren alone.')
        expect(runtime.snapshot.stage.party).toHaveLength(1)
        expect(runtime.snapshot.stage.partyAtTop).toBe(true)
        playedTo(runtime, 'Along the bottom.')
        expect(runtime.snapshot.stage.partyAtTop).toBe(false)
        expect(parseSave({ ...JSON.parse(JSON.stringify(required(save))), stage: { ...required(save).stage, partyAtTop: 'yes' } })).toBeNull()
    })

    it('warn when aimed at a character the story never brings on stage nor into the party', () => {
        expect(problemsOf(['[party: Bryn]', '[shake: Bryn]', '[shake: Brynn]', '[overlay: Sparkles on Wisp]', 'Text.'])).toEqual([
            ['warning', 'aimedAtNewCharacter', 'Brynn'],
            ['warning', 'aimedAtNewCharacter', 'Wisp'],
        ])
    })
})
