import type { DungeonEveryStep, DungeonMark, ListPlace, ListValue, ProjectDocument, StoredCondition, StoredNode } from '../format/storyFormat'
import { conditionsOfMark, dungeonsOf } from '../format/dungeons'
import { decisionNamingCardCounter } from '../format/foeCounters'
import { idsReadBy, listPlaceSplitter, listsOf } from '../format/lists'
import { normalizeName } from '../format/names'
import { placeholdersIn } from '../format/textValues'

export type NameKind = 'decision' | 'counter' | 'memory' | 'ending' | 'style' | 'scene' | 'dungeon'

/**
 * How a place uses a name:
 * - a decision is declared, given a value by a choice or a `[set]`, emptied by `[unset]`, or tested
 *   by a condition;
 * - a counter is declared, changed by `[add]` or `[set]`, or tested;
 * - a memory is remembered, forgotten or tested;
 * - an ending is reached or tested;
 * - a style is declared or used by a page;
 * - a scene is played;
 * - a dungeon is walked, or used by placing the party in it.
 *
 * A decision or a counter may also be shown by a text, `{Mood}`.
 */
export type UseRole =
    'declared' | 'chosen' | 'set' | 'unset' | 'changed' | 'tested' | 'shown' | 'remembered' | 'forgotten' | 'reached' | 'used' | 'played' | 'walked'

export interface NameUse {
    role: UseRole
    documentId: string
    /** Null for the condition of a whole chapter, `[only if]`. */
    nodeId: string | null
    /** The value of a decision concerned, when one is: the option picked, the value set or tested. */
    valueId?: string
    /** A test in a block with an `[else]`: the decision's other values lead there. */
    withElse?: true
    /**
     * The place takes what the name holds, whichever it is: a value copied, an amount compared with, a draw keeping clear
     * of it. A counter that never changes serves there as well as another, and every value of a decision matters.
     */
    readWhole?: true
    /**
     * The letter of the dungeon's mark making the use, at a walk: `[at R: play Rats]` plays its scene wherever
     * the dungeon is walked.
     */
    mark?: string
}

export interface IndexedName {
    kind: NameKind
    id: string
    name: string
    uses: NameUse[]
}

/** What a use adds to its role and place: the value of a decision concerned, a test with an `[else]`, a name read whole. */
type UseDetails = Pick<NameUse, 'valueId' | 'withElse' | 'readWhole' | 'mark'>

/** Records the uses of names made at one place: a node, or a chapter's `[only if]`. */
export interface UseRecorder {
    readonly use: (kind: NameKind, id: string, role: UseRole, details?: UseDetails) => void
    /** The decisions and counters the texts show, `{Mood}`. */
    readonly shown: (texts: readonly string[]) => void
    /** What a place or a value of a list reads: counters as tested, decisions as shown, being read whole. */
    readonly listRead: (place: ListPlace | null, value: ListValue | null) => void
    /** A decision that may be given any of its values: a random draw, a value taken from a list. */
    readonly givenAnyValue: (decisionId: string) => void
    /** A decision given what another holds: any of its values the other has by name. */
    readonly copied: (decisionId: string, fromDecisionId: string) => void
    readonly tested: (condition: StoredCondition, withElse?: boolean) => void
    /** A walk: the dungeon walked, what its marks use, each use marked with its letter, and what its every step uses. */
    readonly walked: (dungeonId: string) => void
    /** `[stop walking: Fled]`: the value named like it, of every dungeon's decision, given. */
    readonly stoppedWalking: (valueName: string) => void
}

/** An index's names by kind and identifier, as `nameKey` writes them. */
export type NamesByKey = ReadonlyMap<string, IndexedName>

const READ_WHOLE = { readWhole: true } as const

export function nameKey(kind: NameKind, id: string): string {
    return `${kind}:${id}`
}

/** Makes the recorder of each place of the project's documents, adding to the uses of the names given. */
export function useRecorders(project: ProjectDocument, names: NamesByKey): (documentId: string, nodeId: string | null) => UseRecorder {
    // `{…}` names a decision or a counter as written. A name asked for is also shown this way, but it
    // is no name of the index.
    const shownNames = new Map<string, { kind: NameKind; id: string }>([
        ...project.decisions.map(decision => [normalizeName(decision.name), { kind: 'decision' as const, id: decision.id }] as const),
        ...project.counters.map(counter => [normalizeName(counter.name), { kind: 'counter' as const, id: counter.id }] as const),
    ])
    const splitPlace = listPlaceSplitter(listsOf(project).map(list => list.name))

    return (documentId, nodeId) => recorderUsing((kind, id, role, details = {}) => {
        names.get(nameKey(kind, id))?.uses.push({ role, documentId, nodeId, ...details })
        // A foe card's counter has no entry of its own; `HP of {Aim}` reads the card the decision's value names.
        const cardDecisionId = kind === 'counter' ? decisionNamingCardCounter(id) : undefined

        if (cardDecisionId !== undefined) {
            names.get(nameKey('decision', cardDecisionId))?.uses.push({ role: 'shown', documentId, nodeId })
        }
    })

    /** The recorder adding each use through `use`: a mark's recorder adds its letter to the uses. */
    function recorderUsing(use: UseRecorder['use']): UseRecorder {
        const recorder: UseRecorder = {
            use,
            shown: texts => {
                // `{Board Cell}` shows a place of a list: the counter naming the place is read.
                const written = texts.flatMap(placeholdersIn).map(name => splitPlace(name)?.place ?? name)

                for (const name of new Set(written.map(normalizeName))) {
                    const target = shownNames.get(name)

                    if (target !== undefined) {
                        use(target.kind, target.id, 'shown')
                    }
                }
            },
            listRead: (place, value) => {
                for (const id of idsReadBy(place, value)) {
                    if (names.has(nameKey('counter', id))) {
                        use('counter', id, 'tested', READ_WHOLE)
                    } else {
                        use('decision', id, 'shown')
                    }
                }
            },
            givenAnyValue: decisionId => {
                for (const value of project.decisions.find(decision => decision.id === decisionId)?.values ?? []) {
                    use('decision', decisionId, 'set', { valueId: value.id })
                }
            },
            copied: (decisionId, fromDecisionId) => {
                const valuesOf = (id: string) => project.decisions.find(decision => decision.id === id)?.values ?? []
                const namesCopied = new Set(valuesOf(fromDecisionId).map(value => normalizeName(value.name)))
                const given = valuesOf(decisionId).filter(value => namesCopied.has(normalizeName(value.name)))

                given.forEach(value => { use('decision', decisionId, 'set', { valueId: value.id }) })

                if (given.length === 0) {
                    use('decision', decisionId, 'set')
                }
                use('decision', fromDecisionId, 'tested', READ_WHOLE)
            },
            tested: (condition, withElse = false) => { recordTest(condition, recorder, withElse) },
            walked: dungeonId => {
                use('dungeon', dungeonId, 'walked')

                for (const dungeon of dungeonsOf(project).filter(candidate => candidate.id === dungeonId)) {
                    for (const mark of dungeon.marks) {
                        const markRecorder = recorderUsing((kind, id, role, details = {}) => { use(kind, id, role, { ...details, mark: mark.letter }) })

                        recordMarkUses(mark, dungeon.decisionId, markRecorder)
                    }
                    recordEveryStepUses(dungeon.everyStep, recorder)
                }
            },
            stoppedWalking: valueName => {
                for (const dungeon of dungeonsOf(project)) {
                    const decision = project.decisions.find(candidate => candidate.id === dungeon.decisionId)
                    const value = decision?.values.find(candidate => normalizeName(candidate.name) === normalizeName(valueName))

                    if (value !== undefined) {
                        use('decision', dungeon.decisionId, 'set', { valueId: value.id })
                    }
                }
            },
        }

        return recorder
    }
}

/**
 * What a mark uses wherever its dungeon is walked: the scene it plays, the conditions it holds, the value
 * its way out gives the dungeon's decision.
 */
function recordMarkUses(mark: DungeonMark, decisionId: string, recorder: UseRecorder): void {
    if (mark.sceneId !== undefined) {
        recorder.use('scene', mark.sceneId, 'played')
    }

    if (mark.wayOutValueId !== undefined) {
        recorder.use('decision', decisionId, 'set', { valueId: mark.wayOutValueId })
    }

    conditionsOfMark(mark).forEach(condition => { recorder.tested(condition) })
}

/** What a dungeon's every step uses wherever it is walked: the changes it makes, the scene it plays, the condition it holds. */
function recordEveryStepUses(everyStep: DungeonEveryStep | undefined, recorder: UseRecorder): void {
    everyStep?.changes.forEach(change => { recordNodeUses(change, recorder) })

    if (everyStep?.sceneId !== undefined) {
        recorder.use('scene', everyStep.sceneId, 'played')
    }

    if (everyStep?.condition !== undefined) {
        recorder.tested(everyStep.condition)
    }
}

function recordTest(condition: StoredCondition, recorder: UseRecorder, withElse: boolean): void {
    switch (condition.type) {
        case 'listItem':
            recorder.listRead(condition.place, condition.value)
            break
        case 'listSize':
            if (condition.otherCounterId !== undefined) {
                recorder.use('counter', condition.otherCounterId, 'tested', READ_WHOLE)
            }
            break
        case 'is':
            recorder.use('decision', condition.decisionId, 'tested', { valueId: condition.valueId, ...(withElse ? { withElse: true as const } : {}) })
            break
        case 'counter':
            recorder.use('counter', condition.counterId, 'tested')

            if (condition.otherCounterId !== undefined) {
                recorder.use('counter', condition.otherCounterId, 'tested', READ_WHOLE)
            }
            break
        case 'remembered':
            recorder.use('memory', condition.memoryId, 'tested')
            break
        case 'endingSeen':
            recorder.use('ending', condition.endingId, 'tested')
            break
        case 'and':
        case 'or':
            condition.conditions.forEach(part => { recordTest(part, recorder, withElse) })
    }
}

type NodeOf<Type extends StoredNode['type']> = Extract<StoredNode, { type: Type }>

type NodeUses<Type extends StoredNode['type']> = (node: NodeOf<Type>, recorder: UseRecorder) => void

const choiceUses: NodeUses<'choice'> = (node, recorder) => {
    recorder.shown(node.options.map(option => option.text))

    for (const option of node.options) {
        recorder.use('decision', node.decisionId, 'chosen', { valueId: option.valueId })

        if (option.condition !== null) {
            recorder.tested(option.condition)
        }
    }
}

const conditionUses: NodeUses<'condition'> = (node, recorder) => {
    const hasElse = node.branches.some(branch => branch.condition === null)

    node.branches.forEach(branch => branch.condition !== null && recorder.tested(branch.condition, hasElse))
}

const countUses: NodeUses<'count'> = (node, recorder) => {
    recorder.use('counter', node.counterId, 'changed')

    if (node.from !== undefined) {
        recorder.use('counter', node.from.counterId, 'tested', READ_WHOLE)
    }

    if (node.fromItem !== undefined) {
        recorder.listRead(node.fromItem.place, null)
    }
}

const gridUses: NodeUses<'grid'> = (node, recorder) => {
    recorder.use('counter', node.counterId, 'changed')

    if (node.markCounterId !== undefined) {
        recorder.use('counter', node.markCounterId, 'changed')
    }
    recorder.shown([node.caption ?? ''])

    for (const counterId of [node.columnsFrom, node.rowsFrom]) {
        if (counterId !== undefined) {
            recorder.use('counter', counterId, 'tested', READ_WHOLE)
        }
    }
}

const gaugeUses: NodeUses<'gauge'> = (node, recorder) => {
    recorder.shown([node.shown?.label ?? ''])

    for (const counterId of [node.counterId, node.shown?.maximum.type === 'counter' ? node.shown.maximum.counterId : null]) {
        if (counterId !== null) {
            recorder.use('counter', counterId, 'shown')
        }
    }
}

const askNumberUses: NodeUses<'askNumber'> = (node, recorder) => {
    recorder.use('counter', node.counterId, 'changed')

    for (const bound of [node.minimum, node.maximum]) {
        if (bound?.type === 'counter') {
            recorder.use('counter', bound.counterId, 'shown')
        }
    }
}

const pageUses: NodeUses<'page'> = (node, recorder) => {
    recorder.shown([node.text])

    for (const styleId of new Set((node.styles ?? []).map(span => span.styleId))) {
        recorder.use('style', styleId, 'used')
    }
}

const NOTHING_USED = () => undefined

/** The names each type of node uses, beside the pictures its stage commands choose by a decision. */
const NODE_USES: { [Type in StoredNode['type']]: NodeUses<Type> } = {
    definition: (node, recorder) => { recorder.use(node.kind, node.definedId, 'declared') },
    choice: choiceUses,
    condition: conditionUses,
    set: (node, recorder) => { recorder.use('decision', node.decisionId, 'set', { valueId: node.valueId }) },
    count: countUses,
    list: (node, recorder) => {
        if (node.change.type === 'set' || node.change.type === 'add') {
            recorder.listRead(node.change.type === 'set' ? node.change.place : null, node.change.value)
        }
    },
    take: (node, recorder) => {
        if (node.into.type === 'counter') {
            recorder.use('counter', node.into.counterId, 'changed')
        } else {
            recorder.givenAnyValue(node.into.decisionId)
        }
    },
    grid: gridUses,
    copy: (node, recorder) => { recorder.copied(node.decisionId, node.fromDecisionId) },
    draw: (node, recorder) => {
        recorder.givenAnyValue(node.decisionId)

        if (node.notInDecisionId !== null) {
            recorder.use('decision', node.notInDecisionId, 'tested', READ_WHOLE)
        }
    },
    gauge: gaugeUses,
    askNumber: askNumberUses,
    askCode: (node, recorder) => {
        for (const valueId of [node.rightValueId, node.wrongValueId]) {
            recorder.use('decision', node.decisionId, 'set', { valueId })
        }
    },
    unset: (node, recorder) => { recorder.use('decision', node.decisionId, 'unset', node.valueId === null ? {} : { valueId: node.valueId }) },
    ending: (node, recorder) => { recorder.use('ending', node.endingId, 'reached') },
    remember: (node, recorder) => { recorder.use('memory', node.memoryId, node.forget === true ? 'forgotten' : 'remembered') },
    play: (node, recorder) => { recorder.use('scene', node.sceneId, 'played') },
    page: pageUses,
    stage: NOTHING_USED,
    walk: (node, recorder) => {
        recorder.walked(node.dungeonId)

        if (node.menuSceneId !== undefined) {
            recorder.use('scene', node.menuSceneId, 'played')
        }
    },
    stopWalking: (node, recorder) => { recorder.stoppedWalking(node.value) },
    placeParty: (node, recorder) => { recorder.use('dungeon', node.dungeonId, 'used') },
    observe: () => undefined,
    ask: NOTHING_USED,
    loop: NOTHING_USED,
    break: NOTHING_USED,
}

/** Records the names a node uses. */
export function recordNodeUses(node: StoredNode, recorder: UseRecorder): void {
    const record = NODE_USES[node.type] as NodeUses<StoredNode['type']>

    record(node, recorder)
}
