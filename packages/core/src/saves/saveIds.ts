import { changedId, type IdChanges } from '../format/sharedNodeIds'
import type { SaveData } from './saveData'

/**
 * A save with the node identifiers it names changed: where it stands, the plays it came through, the pages on a
 * full screen, the options picked and the one waiting for its next choice. Returned as it is when none changed.
 */
export function saveWithIds(save: SaveData, changes: IdChanges): SaveData {
    if (changes.size === 0) {
        return save
    }
    const changed = (id: string) => changedId(id, changes)
    const { page, arrivedBy, stage } = save
    const renamed: SaveData = {
        ...save,
        page: page === null
            ? null
            : { ...page, nodeId: changed(page.nodeId), ...(page.playedFrom === undefined ? {} : { playedFrom: page.playedFrom.map(changed) }) },
        ...(arrivedBy === undefined ? {} : { arrivedBy: { pointKey: changed(arrivedBy.pointKey), optionId: changed(arrivedBy.optionId) } }),
        stage: stage.screen === undefined ? stage : { ...stage, screen: stage.screen.map(changed) },
        choices: save.choices.map(choice => ({ ...choice, choiceId: changed(choice.choiceId), optionId: changed(choice.optionId) })),
    }

    return JSON.stringify(renamed) === JSON.stringify(save) ? save : renamed
}
