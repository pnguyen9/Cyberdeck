import { onScopeDispose } from 'vue'
import { stagesAhead, type PlayableStory, type StageCatalog, type StageState, type StoryRuntime } from '@cyberdeck/core'
import type { Clock, ScheduledTask, Scheduler } from '../playback/timers'
import { isUpperBody } from './stageDrawing'

/** How many stops ahead the pictures are readied at first. */
export const STOPS_AHEAD = 12
/** Looking ahead longer than a frame halves how far it looks. */
export const LOOKING_AHEAD_MILLISECONDS = 16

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
 * needed, with no blink the first time. Looked for once the stop is on screen.
 */
export function usePicturesAhead(dependencies: PicturesAheadDependencies): { prepareAhead: () => void } {
    const { runtime, catalog, scheduler, clock } = dependencies
    let preparing: ScheduledTask | undefined
    /**
     * How many stops ahead the pictures are readied. It is halved whenever looking ahead takes longer
     * than a frame, and drops to none for a story too heavy to look into.
     */
    let stopsAhead = STOPS_AHEAD

    function stagesToCome(): StageState[] | null {
        const remembered = { memoryIds: runtime.memoryIds, endingIds: runtime.endingIds }

        try {
            return [
                runtime.snapshot.stage,
                ...stagesAhead(dependencies.story(), runtime.exportState(), remembered, stopsAhead),
            ]
        } catch {
            return null
        }
    }

    function readyPictures(stages: StageState[]) {
        const urls = new Set(stages.flatMap(stage => [
            stage.backgroundId === null ? null : catalog.backgroundUrl(stage.backgroundId),
            stage.illustrationId === null ? null : catalog.illustrationUrl(stage.illustrationId),
            ...stage.characters.map(onStage => catalog.expressionUrl(onStage.characterId, onStage.expressionId)),
        ]))

        urls.forEach(url => {
            if (url !== null) {
                dependencies.readyPicture(url)
            }
        })

        for (const onStage of stages.flatMap(stage => stage.characters)) {
            const url = isUpperBody(catalog, onStage.characterId)
                ? null
                : catalog.expressionUrl(onStage.characterId, onStage.expressionId)

            if (url !== null) {
                dependencies.readyFeet(url)
            }
        }
    }

    function prepareAhead() {
        preparing?.cancel()

        if (runtime.snapshot.step.type === 'end' || stopsAhead === 0) {
            return
        }
        preparing = scheduler.start(() => {
            const started = clock.now()
            const stages = stagesToCome()

            if (stages === null) {
                return
            }

            if (clock.now() - started > LOOKING_AHEAD_MILLISECONDS) {
                stopsAhead = Math.floor(stopsAhead / 2)
            }
            readyPictures(stages)
        }, 0)
    }

    onScopeDispose(() => preparing?.cancel())
    return { prepareAhead }
}
