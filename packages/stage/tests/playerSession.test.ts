import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { emptyProgress, StoryRuntime, toSave, type HeldChange, type ProgressData, type SaveData } from '@cyberdeck/core'
import type { PageInputs } from '../src/input/playerPage'
import { usePlayerSession, type PlayerSession } from '../src/player/usePlayerSession'
import { inScope, stopScopes } from './effectScopes'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)

const NOW = new Date(2026, 11, 11, 9, 30)
const SEED = 7
const STORY = ['Hello.', '[remember: Secret]', 'After.', '[ending: Gone]', 'Done.']

/** A promise settled or refused from outside, as reading a profile's progress settles later, or fails. */
function deferred() {
    let settle = () => {}
    let fail = () => {}
    const promise = new Promise<void>((resolve, reject) => {
        settle = resolve
        fail = () => reject(new Error('progress not read'))
    })

    return { promise, settle, fail }
}

/**
 * A session over a short story, its parts replaced by ones noting what they are asked, a page that
 * notes who listens to it, and progress loaded when the test says so.
 */
function sessionOver(options: { resumeFrom?: SaveData; resumesFromMap?: boolean } = {}) {
    const story = storyFromText(STORY)
    const calls: string[] = []
    const listening = { inputs: 0, hidden: 0 }
    const listeners: { inputs: PageInputs[]; hidden: (() => void)[] } = { inputs: [], hidden: [] }
    const kept = shallowRef<ProgressData>(emptyProgress(story))
    const loading = deferred()
    const resumed: { save: SaveData; fromMapPoint: boolean }[] = []
    const changes: HeldChange[] = []
    let session: PlayerSession | undefined = undefined

    /** Runs a runtime action and tells the session, as playback does. */
    function act(action: () => void) {
        const created = sessionNow()
        const stepBefore = created.runtime.snapshot.step

        action()
        created.onActed(created.runtime.snapshot.step !== stepBefore)
    }

    function sessionNow(): PlayerSession {
        if (session === undefined) {
            throw new Error('No session yet')
        }
        return session
    }
    session = inScope(() => usePlayerSession({
        story,
        page: {
            listenToInputs: inputs => {
                listening.inputs += 1
                listeners.inputs.push(inputs)
                return () => {
                    listening.inputs -= 1
                }
            },
            onHidden: callback => {
                listening.hidden += 1
                listeners.hidden.push(callback)
                return () => {
                    listening.hidden -= 1
                }
            },
            takeNextInput: () => () => {},
            isOnControl: () => false,
        },
        now: () => NOW,
        newSeed: () => SEED,
        resumeFrom: () => options.resumeFrom ?? null,
        resumesFromMap: () => options.resumesFromMap ?? false,
        parts: () => ({
            progress: {
                progress: kept,
                load: () => {
                    calls.push('load')
                    return loading.promise
                },
                recordStep: () => calls.push('recordStep'),
                recordHeldChange: change => {
                    calls.push('recordHeldChange')
                    sessionNow().runtime.change(change)
                },
                notePlayedNow: () => calls.push('notePlayedNow'),
            },
            cues: {
                leaveStep: () => calls.push('leaveStep'),
                playCues: cues => calls.push(`playCues ${String(cues.length)}`),
                readAloud: () => calls.push('readAloud'),
            },
            input: {
                startListening: () => calls.push('startListening'),
                pressKey: () => false,
                releaseKey: () => {},
                pressButton: () => false,
                releaseButton: () => false,
            },
            playback: {
                decide: action => {
                    calls.push('decide')
                    act(action)
                },
                applyChange: change => {
                    changes.push(change)
                },
                stopBy: stop => calls.push(`stopBy ${stop}`),
            },
            prepareAhead: () => calls.push('prepareAhead'),
            autosave: () => calls.push('autosave'),
            resume: (save, fromMapPoint) => resumed.push({ save, fromMapPoint }),
        }),
    }))
    return { story, session, calls, listening, listeners, kept, loading, resumed, changes, act }
}

describe('the player\'s session', () => {
    it('plays the story given, with its catalog', () => {
        const { story, session } = sessionOver()

        expect(session.runtime.snapshot.step.type).toBe('end')
        expect(session.catalog.fonts).toEqual([])
        expect(session.catalog.musicUrl('none')).toBeNull()
        expect(story.project.name).toBe('Test')
    })

    it('listens to the page\'s inputs at once, then starts a new game once the progress is read', async () => {
        const { session, calls, listening, listeners, kept, loading } = sessionOver()
        const starting = session.start()

        expect(calls).toEqual(['startListening', 'load'])
        expect(listening).toEqual({ inputs: 1, hidden: 0 })
        kept.value = { ...kept.value, memoryIds: ['remembered-before'] }
        loading.settle()
        await starting
        expect(listening).toEqual({ inputs: 1, hidden: 1 })
        expect(calls.slice(2, 4)).toEqual(['decide', 'leaveStep'])
        expect(session.runtime.snapshot.step.type).toBe('page')
        expect(session.runtime.memoryIds).toContain('remembered-before')
        listeners.hidden[0]?.()
        expect(calls.at(-1)).toBe('notePlayedNow')
    })

    it('resumes the save given, from a point of the map as asked', async () => {
        const played = new StoryRuntime(storyFromText(STORY))

        played.start(SEED)
        const save = toSave(storyFromText(STORY), played.exportState(), NOW.toISOString())
        const { session, calls, loading, resumed } = sessionOver({ resumeFrom: save, resumesFromMap: true })
        const starting = session.start()

        loading.settle()
        await starting
        expect(resumed).toEqual([{ save, fromMapPoint: true }])
        expect(calls).not.toContain('decide')
    })

    it('stops the game before it starts when the progress cannot be read, saying why', async () => {
        const { session, calls, listening, loading } = sessionOver()
        const starting = session.start()

        loading.fail()
        await starting
        expect(calls).toEqual(['startListening', 'load', 'stopBy progressNotRead'])
        expect(listening.hidden).toBe(0)
        expect(session.runtime.snapshot.step.type).not.toBe('page')
    })

    it('starts nothing when the player left while the progress was read', async () => {
        const { session, calls, listening, loading } = sessionOver()
        const starting = session.start()

        expect(session.isLeaving()).toBe(false)
        stopScopes()
        expect(session.isLeaving()).toBe(true)
        expect(listening).toEqual({ inputs: 0, hidden: 0 })
        loading.settle()
        await starting
        expect(listening).toEqual({ inputs: 0, hidden: 0 })
        expect(calls).toEqual(['startListening', 'load'])
        expect(session.runtime.snapshot.step.type).toBe('end')
    })

    it('stops listening to the page as the player leaves', async () => {
        const { session, listening, loading } = sessionOver()
        const starting = session.start()

        loading.settle()
        await starting
        stopScopes()
        expect(listening).toEqual({ inputs: 0, hidden: 0 })
    })

    it('after a new step, silences the one before, plays its cues, reads it aloud, notes it and autosaves', () => {
        const { session, calls, act } = sessionOver()

        act(() => session.runtime.start(SEED))
        expect(calls).toEqual(['leaveStep', 'playCues 0', 'readAloud', 'recordStep', 'prepareAhead', 'autosave'])
    })

    it('only plays the cues of an action that stays on its step', () => {
        const { session, calls, act } = sessionOver()

        act(() => session.runtime.start(SEED))
        calls.length = 0
        act(() => {})
        expect(calls).toEqual(['playCues 0'])
    })

    it('does not autosave the end', () => {
        const { session, calls, act } = sessionOver()

        act(() => session.runtime.start(SEED))

        while (session.runtime.snapshot.step.type !== 'end') {
            calls.length = 0
            act(() => session.runtime.next())
        }
        expect(calls).toEqual(['leaveStep', 'playCues 0', 'readAloud', 'recordStep', 'prepareAhead'])
    })

    it('reads again what the profile remembers as the story moves', () => {
        const { session, act } = sessionOver()

        expect(session.remembered.value).toEqual({ memoryIds: [], endingIds: [] })
        act(() => session.runtime.start(SEED))
        act(() => session.runtime.next())
        expect(session.remembered.value.memoryIds).toEqual(session.runtime.memoryIds)
        expect(session.remembered.value.memoryIds).toHaveLength(1)
    })

    it('hands a value changed by hand to the story and the progress, and reads the memories again', () => {
        const { session, calls, changes, act } = sessionOver()
        const change: HeldChange = { type: 'ending', endingId: 'by-hand', isHeld: true }

        act(() => session.runtime.start(SEED))
        session.changeHeld(change)
        expect(changes).toEqual([change])
        expect(calls.at(-1)).toBe('recordHeldChange')
        expect(session.remembered.value.endingIds).toEqual(['by-hand'])
    })
})
