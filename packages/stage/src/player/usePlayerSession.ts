/**
 * A game's session, apart from the player's template: the story's runtime and the stage's catalog,
 * what follows each runtime action, the start or resume once the profile's progress is read, the
 * values an author changes by hand, and the leaving.
 */

import { onScopeDispose, shallowRef, type Ref } from 'vue'
import {
    createStageCatalog,
    minutesAway,
    StoryRuntime,
    type HeldChange,
    type PlayableStory,
    type SaveData,
    type SeedSource,
    type StageCatalog,
} from '@cyberdeck/core'
import type { PlayerInput } from '../input/usePlayerInput'
import type { Playback } from '../playback/usePlayback'
import type { PlayerPagePort } from '../input/playerPage'
import type { Cues } from './useCues'
import type { PlayerProgress } from './useProgress'

/** The parts of the player built over the session's runtime, which the session drives. */
export interface SessionParts {
    progress: Pick<PlayerProgress, 'progress' | 'load' | 'recordStep' | 'recordHeldChange' | 'notePlayedNow'>
    cues: Pick<Cues, 'leaveStep' | 'playCues' | 'readAloud'>
    input: Pick<PlayerInput, 'startListening' | 'pressKey' | 'releaseKey' | 'pressButton' | 'releaseButton'>
    playback: Pick<Playback, 'decide' | 'applyChange' | 'stopBy'>
    /** Readies the pictures of the steps ahead. */
    prepareAhead: () => void
    autosave: () => void
    resume: (save: SaveData, fromMapPoint: boolean) => void
}

export interface PlayerSessionDependencies {
    story: PlayableStory
    page: PlayerPagePort
    now: () => Date
    newSeed: SeedSource
    /** Read as the session starts: the save to resume, or null for a new game. */
    resumeFrom: () => SaveData | null
    /** `resumeFrom` is a point of the map: the lasting values stay as the profile keeps them. */
    resumesFromMap: () => boolean
    /** Read only once the session starts or acts, since they are built over its runtime. */
    parts: () => SessionParts
}

/** What the profile remembers and the endings it has seen. */
export interface Remembered {
    memoryIds: readonly string[]
    endingIds: readonly string[]
}

export interface PlayerSession {
    readonly runtime: StoryRuntime
    readonly catalog: StageCatalog
    /** Read again after each runtime action and each value changed by hand. */
    readonly remembered: Readonly<Ref<Remembered>>
    /** Set once the player is taken off the page, for the work still running then. */
    isLeaving: () => boolean
    /** After each runtime action: a new page or choice silences the one before, then plays its cues, is read aloud and autosaves. */
    onActed: (isNewStep: boolean) => void
    /**
     * Listens to the page's inputs, reads the profile's progress, then starts the game or resumes the
     * save. Once the progress is read, hiding or closing the page notes the time played. A progress that
     * cannot be read stops the game before it starts, the end screen saying why.
     */
    start: () => Promise<void>
    /**
     * A value an author changed by hand in the State panel: the story reads it from now on, and what the
     * profile remembers or has seen is kept for the next previews, as a player's would be.
     */
    changeHeld: (change: HeldChange) => void
}

export function usePlayerSession(dependencies: PlayerSessionDependencies): PlayerSession {
    const { story, page, now, parts } = dependencies
    const runtime = new StoryRuntime(story)
    const catalog = createStageCatalog(story)
    const remembered = shallowRef<Remembered>(rememberedNow())
    /** What stops each listening to the page, once the player is taken off it. */
    const stopListening: (() => void)[] = []
    let isLeaving = false

    function rememberedNow(): Remembered {
        return { memoryIds: runtime.memoryIds, endingIds: runtime.endingIds }
    }

    function onActed(isNewStep: boolean) {
        const { cues, progress, prepareAhead, autosave } = parts()

        if (isNewStep) {
            cues.leaveStep()
        }
        cues.playCues(runtime.takeCues())

        if (isNewStep) {
            cues.readAloud()
            progress.recordStep()
            prepareAhead()
        }

        if (isNewStep && runtime.snapshot.step.type !== 'end') {
            autosave()
        }
        remembered.value = rememberedNow()
    }

    async function start() {
        const { input, progress, playback, resume } = parts()

        input.startListening()
        stopListening.push(page.listenToInputs(input))

        try {
            await progress.load()
        } catch {
            if (!isLeaving) {
                playback.stopBy('progressNotRead')
            }
            return
        }

        // Left while the progress was read: nothing to start, and no listener the leaving could remove.
        if (isLeaving) {
            return
        }
        stopListening.push(page.onHidden(progress.notePlayedNow))
        const kept = progress.progress.value

        runtime.useClock({ now, minutesAway: minutesAway(kept, now()) })
        runtime.useMemory(kept)
        runtime.useLasting(kept.lasting ?? { decisions: {}, counters: {} })
        const save = dependencies.resumeFrom()

        if (save === null) {
            playback.decide(() => runtime.start(dependencies.newSeed()))
        } else {
            resume(save, dependencies.resumesFromMap())
        }
    }

    function changeHeld(change: HeldChange) {
        const { playback, progress } = parts()

        playback.applyChange(change)
        progress.recordHeldChange(change)
        remembered.value = rememberedNow()
    }

    onScopeDispose(() => {
        stopListening.splice(0).forEach(stop => stop())
        isLeaving = true
    })
    return { runtime, catalog, remembered, isLeaving: () => isLeaving, onActed, start, changeHeld }
}
