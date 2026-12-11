import {
    isStageLocked,
    journalOf,
    seedForReading,
    stateFromSave,
    type PlayableStory,
    type ProgressData,
    type SaveData,
} from '@cyberdeck/core'

/**
 * What a point held, as it was then, one line per value; undefined when it held none. Players see
 * what the journal shows them. On the map of every path (`isEveryPath`), the author sees every value.
 */
export function pointValues(save: SaveData, story: PlayableStory, progress: ProgressData, isEveryPath: boolean): string | undefined {
    if (isEveryPath) {
        const lines = [
            ...Object.entries(save.decisions).map(([name, values]) => `${name}: ${values.join(', ')}`),
            ...Object.entries(save.counters ?? {}).map(([name, count]) => `${name}: ${String(count)}`),
        ]

        return lines.length === 0 ? undefined : lines.join('\n')
    }
    const entries = journalOf(story.project, stateFromSave(story, save, seedForReading), progress.endingIds).entries

    return entries.length === 0 ? undefined : entries.map(entry => `${entry.name}: ${entry.items.join(', ')}`).join('\n')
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
