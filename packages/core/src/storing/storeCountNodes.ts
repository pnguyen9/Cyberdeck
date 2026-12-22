import { unitsFromSaved as unitsOf } from '../format/counterNumbers'
import type { StoredNode } from '../format/storyFormat'
import type { AddNode, AskBound, AskNumberNode, GaugeNode, GridNode } from '../importer/importTypes'
import type { ImportRegistries } from './importRegistries'
import { storedBound } from './storedAmounts'

/** `[add: …]`: a number, or another counter's value times a factor, added to a counter. */
export function storeAddNode(node: AddNode, id: string, { counters }: ImportRegistries): StoredNode {
    const counter = counters.find(node.counter)

    if (node.from !== undefined) {
        return {
            type: 'count',
            id,
            counterId: counter.id,
            operation: 'add',
            amount: 0,
            from: { counterId: counters.find(node.from.counter).id, factor: node.from.factor },
        }
    }
    return { type: 'count', id, counterId: counter.id, operation: 'add', amount: unitsOf(node.amount, counter) }
}

/** `[ask number: …]`: its default and bounds in the units of the counter it fills. */
export function storeAskNumberNode(node: AskNumberNode, id: string, { counters }: ImportRegistries): StoredNode {
    const counter = counters.find(node.counter)
    const bound = (written: AskBound | null) => written === null ? null : storedBound(written, counter, counters)

    return {
        type: 'askNumber',
        id,
        counterId: counter.id,
        ...(node.shownAs === undefined ? {} : { shownAs: node.shownAs }),
        defaultAmount: unitsOf(node.defaultAmount, counter),
        minimum: bound(node.minimum),
        maximum: bound(node.maximum),
    }
}

/** `[gauge: …]`: the counter it shows, and its maximum when it is shown. */
export function storeGaugeNode(node: GaugeNode, id: string, { counters, stage }: ImportRegistries): StoredNode {
    const counter = node.counter === null ? null : counters.find(node.counter)
    const shown = node.shown === null || counter === null ? null : {
        maximum: storedBound(node.shown.maximum, counter, counters),
        place: node.shown.place,
        color: node.shown.color,
        numbers: node.shown.numbers,
        label: node.shown.label,
        ...(node.shown.on === undefined ? {} : stage.aimedCard(node.shown.on)),
        ...(node.shown.onParty === true ? { onParty: true as const } : {}),
    }

    return { type: 'gauge', id, counterId: counter?.id ?? null, shown }
}

/** `[grid: …]`: the counter it fills, its size as numbers or counters, its list and the character drawing its tiles. */
export function storeGridNode(node: GridNode, id: string, { counters, reading, stage }: ImportRegistries): StoredNode {
    return {
        type: 'grid',
        id,
        counterId: counters.find(node.counter).id,
        columns: typeof node.columns === 'number' ? node.columns : 1,
        rows: typeof node.rows === 'number' ? node.rows : 1,
        ...(typeof node.columns === 'string' ? { columnsFrom: counters.find(node.columns).id } : {}),
        ...(typeof node.rows === 'string' ? { rowsFrom: counters.find(node.rows).id } : {}),
        ...(node.caption === undefined ? {} : { caption: node.caption }),
        ...(node.marking === undefined ? {} : { markCounterId: counters.find(node.marking).id }),
        ...(node.edgeToEdge === true ? { edgeToEdge: true as const } : {}),
        listId: reading.lists.find(node.list).id,
        characterId: node.character === null ? null : stage.character(node.character).id,
    }
}
