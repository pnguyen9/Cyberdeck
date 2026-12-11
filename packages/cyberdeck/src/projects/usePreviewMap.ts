import { emptyProgress, exploreStory, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT, type SaveStore, type Scheduler } from '@cyberdeck/stage'
import { computed, ref, shallowRef } from 'vue'
import type { appMessages } from '../i18n/appMessages'

export interface PreviewMapDependencies {
    /** Where the previews save, apart from the profiles of Datajack. */
    saves: Pick<SaveStore, 'read' | 'readProgress'>
    scheduler: Scheduler
    /** The time in milliseconds, which bounds how long a story is explored. */
    now: () => number
    messages: () => Pick<typeof appMessages.en, 'exploring' | 'showEveryPath' | 'showPlayed'>
}

/** The story previewed. `newGame` counts the new games started from the preview's end screen: each one plays in a fresh player. */
export interface Previewing {
    story: PlayableStory
    resumeFrom: SaveData | null
    fromMap?: true
    newGame?: number
}

/** The map of the story previewed: the routes the previews explored, and every path once explored. */
export interface PreviewMap {
    story: PlayableStory
    progress: ProgressData
    everyPath: { progress: ProgressData; isWhole: boolean } | null
}

/** How long the button says the story is being explored before the work begins, in milliseconds. */
const EXPLORING_DELAY = 30

/** The preview of a story and its map, as Datajack shows players theirs. */
export function usePreviewMap(dependencies: PreviewMapDependencies) {
    const { saves, scheduler, now, messages } = dependencies

    const previewing = shallowRef<Previewing | null>(null)
    const previewMap = shallowRef<PreviewMap | null>(null)
    /** Between the paths the previews played and every path, explored from the story once asked for. */
    const isExploring = ref(false)
    /** Each story previewed is explored once: switching back and forth shows the same map. */
    const explored = new WeakMap<PlayableStory, ReturnType<typeof exploreStory>>()

    function preview(story: PlayableStory, resumeFrom: SaveData | null) {
        previewing.value = { story, resumeFrom }
    }

    function leavePreview() {
        previewing.value = null
    }

    function startNewGame() {
        if (previewing.value !== null) {
            previewing.value = { story: previewing.value.story, resumeFrom: null, newGame: (previewing.value.newGame ?? 0) + 1 }
        }
    }

    function switchPreviewMap() {
        const shown = previewMap.value

        if (shown === null || isExploring.value) {
            return
        }

        if (shown.everyPath !== null) {
            previewMap.value = { ...shown, everyPath: null }
            return
        }

        const known = explored.get(shown.story)

        if (known !== undefined) {
            previewMap.value = { ...shown, everyPath: known }
            return
        }

        // A large story takes a moment to explore: the button says so before the work begins.
        isExploring.value = true
        scheduler.start(() => {
            const everyPath = exploreStory(shown.story, now)

            explored.set(shown.story, everyPath)
            previewMap.value = { ...shown, everyPath }
            isExploring.value = false
        }, EXPLORING_DELAY)
    }

    async function showPreviewMap(story: PlayableStory) {
        const progress = await saves.readProgress(story.project.id) ?? emptyProgress(story)

        previewing.value = null
        previewMap.value = { story, progress, everyPath: null }

        // Nothing played yet: the map of every path is what there is to see.
        if (progress.points.length === 0) {
            switchPreviewMap()
        }
    }

    /** Back to the preview, where it was left to look at the map: its autosave. */
    async function closePreviewMap() {
        const shown = previewMap.value

        previewMap.value = null

        if (shown !== null) {
            previewing.value = { story: shown.story, resumeFrom: await saves.read(shown.story.project.id, AUTOSAVE_SLOT) }
        }
    }

    /** Previewing from a point of the map starts there, its state as it was reached. */
    function previewFromPoint(save: SaveData) {
        const shown = previewMap.value

        previewMap.value = null

        if (shown !== null) {
            previewing.value = { story: shown.story, resumeFrom: save, fromMap: true }
        }
    }

    /** The map shown, with the paths it draws: every path once explored and shown, or else those the previews played. */
    const mapShown = computed(() => {
        const shown = previewMap.value

        return shown === null ? null : { ...shown, drawn: shown.everyPath?.progress ?? shown.progress }
    })
    const switchLabel = computed(() => {
        if (isExploring.value) {
            return messages().exploring
        }

        return previewMap.value?.everyPath == null ? messages().showEveryPath : messages().showPlayed
    })

    return {
        previewing: computed(() => previewing.value),
        previewMap: mapShown,
        switchLabel,
        preview,
        leavePreview,
        startNewGame,
        switchPreviewMap,
        showPreviewMap,
        closePreviewMap,
        previewFromPoint,
    }
}
