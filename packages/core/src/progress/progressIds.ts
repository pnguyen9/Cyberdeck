import { changedId, type IdChanges } from '../format/sharedNodeIds'
import { saveWithIds } from '../saves/saveIds'
import { emptyProgressOf, mergeProgress, type ProgressData, type ProgressPoint, type ProgressTarget } from './progress'

function targetWithIds(target: ProgressTarget | null, changes: IdChanges): ProgressTarget | null {
    return target?.type === 'point' ? { type: 'point', key: changedId(target.key, changes) } : target
}

function pointWithIds(point: ProgressPoint, changes: IdChanges): ProgressPoint {
    const changed = (id: string) => changedId(id, changes)
    const { offeredIn } = point

    return {
        ...point,
        key: changed(point.key),
        choiceId: changed(point.choiceId),
        save: saveWithIds(point.save, changes),
        taken: point.taken.map(option => ({ optionId: changed(option.optionId), next: targetWithIds(option.next, changes) })),
        ...(offeredIn === undefined
            ? {}
            : { offeredIn: Object.fromEntries(Object.entries(offeredIn).map(([optionId, save]) => [changed(optionId), saveWithIds(save, changes)])) }),
    }
}

/**
 * Progress with the node identifiers it names changed: its points, where their options led and the pages read. Two
 * points that become one, reached in two languages before they shared their identifiers, are put together as progress
 * brought from elsewhere is. Returned as it is when nothing it names changed.
 */
export function progressWithIds(progress: ProgressData, changes: IdChanges): ProgressData {
    const changed = (id: string) => changedId(id, changes)
    const names = [...progress.readPageIds, ...progress.points.flatMap(point => [point.key, ...point.taken.map(option => option.optionId)])]

    if (!names.some(id => changed(id) !== id)) {
        return progress
    }
    const renamed: ProgressData = { ...progress, points: [], readPageIds: [...new Set(progress.readPageIds.map(changed))] }

    return progress.points.reduce(
        (joined, point) => mergeProgress(joined, { ...emptyProgressOf(progress.game), points: [pointWithIds(point, changes)] }),
        renamed,
    )
}
