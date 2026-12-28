/**
 * What this profile has seen of the game over every playthrough: pages read, the map's choices and
 * the options picked there, endings, memories, lasting values, illustrations, and when it last
 * played. Kept in the save store, written one change after the other.
 */

import { shallowRef, type Ref } from 'vue'
import {
    emptyProgress,
    makesMapPoints,
    omit,
    recordChoiceReached,
    recordEndReached,
    recordIllustrationSeen,
    recordLasting,
    recordMemories,
    recordOptionPicked,
    recordPageRead,
    recordPlaying,
    type HeldChange,
    type PendingOption,
    type PlayableStory,
    type ProgressData,
    type StoryRuntime,
} from '@cyberdeck/core'
import type { SaveStore } from '../shared/saveStore'

export interface ProgressDependencies {
    runtime: StoryRuntime
    story: () => PlayableStory
    saveStore: () => SaveStore
    /** The date and time now, which the map and `time away` record. */
    now: () => Date
    /** Whether the game misses chapters: running out of them is no end to record. */
    isMissingChapters: () => boolean
}

export interface PlayerProgress {
    /** Empty until `load` has read it. */
    readonly progress: Readonly<Ref<ProgressData>>
    /** Whether the page shown had been read before: skipping passes only those. */
    wasPageRead: () => boolean
    /** The option picked last, until the map learns where it leads. */
    pendingOption: () => PendingOption | null
    /**
     * Reads what the profile kept. The empty progress stays where the profile has none. Rejects when the store fails to
     * read it, and nothing is written from then on: it would replace what the profile had reached.
     */
    load: () => Promise<void>
    /** Notes the page read, the choice reached or the end, and where the option picked last led. */
    recordStep: () => void
    /** Before an option plays forward: the map learns which option of its choice was picked, and a player's pick is a decision. */
    recordChoosing: (optionId: string, isPlayersPick: boolean) => void
    /**
     * Notes when the player last decided something (a new game, an option, a tile, an answer) or left
     * the game, which `time away` counts from. Pages read are not counted, so continuing a game to
     * reread its last page and reach its end, then starting a new one, still counts the time away
     * since the visit before.
     */
    notePlayedNow: () => void
    /**
     * The option picked last waits to learn where it leads. Going back keeps it waiting, since a page
     * stepped back to after the pick still leads to the next choice. Going back to its choice or
     * before it forgets the option.
     */
    forgetPendingIfUndone: () => void
    /** A save resumed: the option it was reached by, and how many options its playthrough had picked. */
    arriveBy: (option: PendingOption | null, choiceCount: number) => void
    /** Keeps the language the player picked for the game, which its next new game plays in. False, the one before staying, when it could not be written. */
    recordLanguage: (language: string) => Promise<boolean>
    /** A value an author changed by hand: what the profile remembers or has seen follows it. */
    recordHeldChange: (change: HeldChange) => void
    /** Settles once every change asked so far is written. */
    writing: () => Promise<unknown>
}

export function useProgress(dependencies: ProgressDependencies): PlayerProgress {
    const { runtime, story, saveStore, now } = dependencies
    const progress = shallowRef<ProgressData>(emptyProgress(story()))
    let pageWasRead = false
    /** The choice shown last, and the option picked there until we know where it leads. */
    let currentPointKey: string | null = null
    let pendingOption: PendingOption | null = null
    /** How many options the playthrough had picked with the one waiting: going back to before it undoes it. */
    let pendingChoiceCount = 0
    /**
     * Written one change after the other, so that a new game waiting for the last starts with the
     * lasting values read back from there, the ending just reached included.
     */
    let progressWriting: Promise<boolean> = Promise.resolve(true)
    let isUnread = false
    /** The language written last, which one that could not be written gives its place back to. */
    let languageWritten: string | undefined

    function writeProgress(recorded: ProgressData): Promise<boolean> {
        if (isUnread) {
            return Promise.resolve(false)
        }
        progressWriting = progressWriting
            .then(() => saveStore().writeProgress(story().project.id, recorded))
            .catch(() => false)
        return progressWriting
    }

    /** Keeps what the profile has reached, written when it changed. */
    function keepProgress(recorded: ProgressData) {
        if (recorded !== progress.value) {
            progress.value = recorded
            void writeProgress(recorded)
        }
    }

    async function recordLanguage(language: string): Promise<boolean> {
        progress.value = { ...progress.value, language }

        if (await writeProgress(progress.value)) {
            languageWritten = language
            return true
        }

        if (progress.value.language === language) {
            progress.value = { ...omit(progress.value, 'language'), ...languageWritten === undefined ? {} : { language: languageWritten } }
        }
        return false
    }

    async function load() {
        try {
            progress.value = await saveStore().readProgress(story().project.id) ?? progress.value
            languageWritten = progress.value.language
            isUnread = false
        } catch (error) {
            isUnread = true
            throw error
        }
    }

    function recordStep() {
        const step = runtime.snapshot.step
        let recorded = progress.value

        if (step.type === 'page') {
            pageWasRead = recorded.readPageIds.includes(step.page.id)
            recorded = recordPageRead(recorded, step.page.id)
        } else if (step.type === 'choice' && !makesMapPoints(runtime.snapshot.stage)) {
            // A part played as a game makes no points: the map goes from the choice before it to the one after.
            currentPointKey = null
        } else if (step.type === 'choice') {
            const reached = recordChoiceReached(recorded, story(), runtime.exportState(), pendingOption, now().toISOString())

            recorded = reached.progress
            currentPointKey = reached.pointKey
            pendingOption = null
        } else if (step.type === 'end') {
            // Chapters not installed are where the story goes on: running out of them is no end to show on the map.
            if (step.endingId !== null || !dependencies.isMissingChapters()) {
                recorded = recordEndReached(recorded, step.endingId, pendingOption)
            }
            pendingOption = null
        }
        recorded = recordMemories(recorded, runtime.memoryIds, runtime.forgottenMemoryIds)
        recorded = recordLasting(recorded, runtime.lastingValues)
        recorded = recordIllustrationSeen(recorded, runtime.snapshot.stage.illustrationId)
        keepProgress(recorded)
    }

    function recordChoosing(optionId: string, isPlayersPick: boolean) {
        let recorded = progress.value

        if (makesMapPoints(runtime.snapshot.stage)) {
            pendingOption = currentPointKey === null ? null : { pointKey: currentPointKey, optionId }
            pendingChoiceCount = runtime.snapshot.choices.length + 1

            if (pendingOption !== null) {
                recorded = recordOptionPicked(recorded, pendingOption)
            }
        }
        keepProgress(isPlayersPick ? recordPlaying(recorded, now()) : recorded)
    }

    function forgetPendingIfUndone() {
        const choices = runtime.snapshot.choices

        if (
            pendingOption !== null
            && (choices.length < pendingChoiceCount || choices[pendingChoiceCount - 1]?.optionId !== pendingOption.optionId)
        ) {
            pendingOption = null
        }
    }

    function recordHeldChange(change: HeldChange) {
        let recorded = recordMemories(progress.value, runtime.memoryIds, runtime.forgottenMemoryIds)

        if (change.type === 'ending') {
            recorded = { ...recorded, endingIds: runtime.endingIds }
        }
        recorded = recordLasting(recorded, runtime.lastingValues)
        keepProgress(recorded)
    }

    return {
        progress,
        wasPageRead: () => pageWasRead,
        pendingOption: () => pendingOption,
        load,
        recordStep,
        recordChoosing,
        notePlayedNow: () => keepProgress(recordPlaying(progress.value, now())),
        forgetPendingIfUndone,
        arriveBy: (option, choiceCount) => {
            pendingOption = option
            pendingChoiceCount = choiceCount
        },
        recordLanguage,
        recordHeldChange,
        writing: () => progressWriting,
    }
}
