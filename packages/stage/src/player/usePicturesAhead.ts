import { onScopeDispose } from 'vue'
import { stagesAhead, type PlayableStory, type StageCatalog, type StageState, type StoryRuntime } from '@cyberdeck/core'
import type { Clock, ScheduledTask, Scheduler } from '../ports/timers'
import { isUpperBody } from './stageDrawing'

/** How long the player looks ahead at a time, about half a frame, before leaving the page a breath. */
export const LOOKING_AHEAD_MILLISECONDS = 8
/** The breath left before looking further: a key pressed or a frame due meanwhile goes first. */
export const BETWEEN_LOOKS_MILLISECONDS = 4

export interface PicturesAheadDependencies {
    runtime: Pick<StoryRuntime, 'snapshot' | 'exportState' | 'memoryIds' | 'endingIds'>
    story: () => PlayableStory
    catalog: Pick<StageCatalog, 'backgroundUrl' | 'illustrationUrl' | 'expressionUrl' | 'framing'>
    scheduler: Scheduler
    clock: Clock
    /** Decodes a picture, so that it is drawn the moment it is needed. */
    readyPicture: (url: string) => void
    /** Measures where a full-body sprite's feet stand, for sizes near or far to change around them. */
    readyFeet: (url: string) => void
}

/**
 * The pictures of the next stops, readied while this one is read: each is drawn the moment it is
 * needed, with no blink the first time. Looked for once the stop is on screen, a little at a time, so
 * that a slow machine looks as far as a fast one without holding the page.
 */
export function usePicturesAhead(dependencies: PicturesAheadDependencies): { prepareAhead: () => void } {
    const { runtime, catalog, scheduler, clock } = dependencies
    let preparing: ScheduledTask | undefined

    /** The stage shown, then those of the stops to come, each worked out once asked for. */
    function* stagesToCome(): Generator<StageState, void, undefined> {
        yield runtime.snapshot.stage
        yield* stagesAhead(dependencies.story(), runtime.exportState(), { memoryIds: runtime.memoryIds, endingIds: runtime.endingIds })
    }

    /** Readies the pictures of a stage, but for those already `readied` since the stop was reached. */
    function readyPictures(stage: StageState, readied: Set<string>) {
        const sprites = stage.characters.map(({ characterId, expressionId }) => ({ characterId, url: catalog.expressionUrl(characterId, expressionId) }))
        const covering = [
            stage.backgroundId === null ? null : catalog.backgroundUrl(stage.backgroundId),
            stage.illustrationId === null ? null : catalog.illustrationUrl(stage.illustrationId),
        ].map(url => ({ characterId: null, url }))

        for (const { characterId, url } of [...covering, ...sprites]) {
            if (url === null || readied.has(url)) {
                continue
            }
            readied.add(url)
            dependencies.readyPicture(url)

            if (characterId !== null && !isUpperBody(catalog, characterId)) {
                dependencies.readyFeet(url)
            }
        }
    }

    /** The next stage to come. Null once there is none, or when the story cannot be played further. */
    function nextOf(stages: Iterator<StageState, void, undefined>): StageState | null {
        try {
            return stages.next().value ?? null
        } catch {
            return null
        }
    }

    function lookOn(stages: Iterator<StageState, void, undefined>, readied: Set<string>) {
        const started = clock.now()

        do {
            const stage = nextOf(stages)

            if (stage === null) {
                return
            }
            readyPictures(stage, readied)
        } while (clock.now() - started < LOOKING_AHEAD_MILLISECONDS)

        preparing = scheduler.start(() => lookOn(stages, readied), BETWEEN_LOOKS_MILLISECONDS)
    }

    function prepareAhead() {
        preparing?.cancel()

        if (runtime.snapshot.step.type !== 'end') {
            preparing = scheduler.start(() => lookOn(stagesToCome(), new Set()), 0)
        }
    }

    onScopeDispose(() => preparing?.cancel())
    return { prepareAhead }
}
