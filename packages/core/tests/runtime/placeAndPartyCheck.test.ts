import { describe, expect, it } from 'vitest'
import { checkReferences, exportText, importText, parseSave, playerFormatVersion, stateFromSave, StoryRuntime, toSave } from '../../src/index'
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

function resumedFromSave(story: ReturnType<typeof storyFromText>, runtime: StoryRuntime): StoryRuntime {
    const save = parseSave(JSON.parse(JSON.stringify(toSave(story, runtime.exportState(), '2026-12-20T00:00:00.000Z'))))
    const resumed = new StoryRuntime(story)

    resumed.restoreState(stateFromSave(story, required(save), () => 0))
    return resumed
}

describe('A place heading the text box', () => {
    it('is kept until another place or none, written back as typed, and kept by saves', () => {
        const story = storyFromText(['[place: School rooftop]', 'Up here.', 'Still here.', '[place: none]', 'Nowhere.'])
        const runtime = new StoryRuntime(story)

        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[place: School rooftop]')
        runtime.start(0)
        playedTo(runtime, 'Up here.')
        expect(runtime.snapshot.stage.place).toBe('School rooftop')
        playedTo(runtime, 'Still here.')
        expect(resumedFromSave(story, runtime).snapshot.stage.place).toBe('School rooftop')
        playedTo(runtime, 'Nowhere.')
        expect(runtime.snapshot.stage.place).toBeNull()
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('warns about a name too long to fit beside the heading', () => {
        const imported = importText(`[place: ${'A very long name for a place, '.repeat(2)}]\nText.`, { layout: monospaceLayout, locale: 'en' })

        expect([...imported.problems, ...checkReferences(imported)].map(problem => problem.code)).toEqual(['placeNameTooLong'])
    })
})

describe('Checking the party', () => {
    it('is a cue played once as reached, leaving the stage as it was', () => {
        const story = storyFromText(['[party: Bryn, Ash]', 'Camp.', '[check party]', 'Checked.'])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        playedTo(runtime, 'Camp.')
        runtime.takeCues()
        const stage = runtime.snapshot.stage

        playedTo(runtime, 'Checked.')
        expect(runtime.takeCues()).toEqual([{ type: 'checkParty' }])
        expect(runtime.snapshot.stage).toEqual(stage)
        expect(exportText(story.project, story.chapters, { declareDecisions: true })).toContain('[check party]')
    })

    it('hides the cards beside a walk when told, after the members or after `at the top`, kept by saves', () => {
        const story = storyFromText([
            '[party: Bryn, Ash, hidden while walking]',
            'Hidden.',
            '[party: Bryn at the top, hidden while walking]',
            'Both.',
            '[party: Bryn]',
            'Shown.',
        ])
        const runtime = new StoryRuntime(story)
        const exported = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(exported).toContain('[party: Bryn, Ash, hidden while walking]')
        expect(exported).toContain('[party: Bryn at the top, hidden while walking]')
        runtime.start(0)
        playedTo(runtime, 'Hidden.')
        expect(runtime.snapshot.stage).toMatchObject({ partyHiddenWhileWalking: true, partyAtTop: false })
        expect(runtime.snapshot.stage.party).toHaveLength(2)
        playedTo(runtime, 'Both.')
        expect(runtime.snapshot.stage).toMatchObject({ partyHiddenWhileWalking: true, partyAtTop: true })
        expect(resumedFromSave(story, runtime).snapshot.stage).toMatchObject({ partyHiddenWhileWalking: true, partyAtTop: true })
        playedTo(runtime, 'Shown.')
        expect(runtime.snapshot.stage.partyHiddenWhileWalking).toBe(false)
    })
})
