import {
    isStageLocked,
    journalOf,
    seedForReading,
    stateFromSave,
    type PlayableStory,
    type ProgressData,
    type SaveData,
} from '@cyberdeck/core'

/** A value a point held, by its name: a decision's values, or a counter's number alone. */
export interface MapPointValue {
    name: string
    items: readonly string[]
}

/**
 * What a point held, as it was then, one entry per value; none when it held none. Players see what
 * the journal shows them. On the map of every path (`isEveryPath`), the author sees every value.
 */
export function pointValues(save: SaveData, story: PlayableStory, progress: ProgressData, isEveryPath: boolean): readonly MapPointValue[] {
    if (isEveryPath) {
        return [
            ...Object.entries(save.decisions).map(([name, values]) => ({ name, items: values })),
            ...Object.entries(save.counters ?? {}).map(([name, count]) => ({ name, items: [String(count)] })),
        ]
    }

    return journalOf(story.project, stateFromSave(story, save, seedForReading), progress.endingIds).entries
        .map(entry => ({ name: entry.name, items: entry.items }))
}

/**
 * Playing from a point reached where the story goes only forward would take the player back: not
 * while that holds. An author testing the story (`ignoresLocks`) plays from any point.
 */
export function canPlayFrom(save: SaveData, progress: ProgressData, ignoresLocks: boolean): boolean {
    return (
        ignoresLocks
        || !isStageLocked({ gameMode: save.stage.game ?? null, noGoingBack: save.stage.locked ?? null }, progress.endingIds.length > 0)
    )
}
