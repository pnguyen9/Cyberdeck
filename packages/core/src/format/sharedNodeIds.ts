import type { ChapterDocument, StoredChoice, StoredConditionNode, StoredNode } from './storyFormat'

/**
 * A story's languages share their node identifiers: the map's points, the options taken, the pages read
 * and a save's place all name nodes, so that what was played in one language counts in the others. A
 * translation takes the identifiers of the first language's nodes it lines up with, by structure:
 *
 * - the nodes that shape the story (choices, conditions, loops, plays, endings, breaks) are lined up
 *   in order, each with the one of the same kind that tests or offers the same things, skipping those
 *   the other text does not have;
 * - between two of them, the other nodes (pages, staging, values set…) pair in order, kind by kind;
 * - a choice's options pair by the value they give, in whatever order they come, a condition's branches by what they
 *   test.
 *
 * A node of the translation with no partner keeps its own identifier: a page more where the
 * translation needs more pages, or a part written differently. What is read there counts in its
 * language only.
 */

/** Identifiers changed: a translation's own, each to the first language's it lines up with. */
export type IdChanges = ReadonlyMap<string, string>

/** What a node that shapes the story offers or tests: those of two texts line up when it is the same. Null for any other node. */
function shapeOf(node: StoredNode): string | null {
    switch (node.type) {
        case 'choice':
            return `choice:${node.decisionId}:${node.options.map(option => option.valueId).sort().join(',')}`
        case 'condition':
            return `condition:${JSON.stringify(node.branches.map(branch => branch.condition))}`
        case 'loop':
            return 'loop'
        case 'break':
            return 'break'
        case 'play':
            return `play:${node.sceneId}`
        case 'ending':
            return `ending:${node.endingId}`
        default:
            return null
    }
}

/** The places, in each list, of the nodes that line up: the longest run of shapes both lists have in the same order. */
function alignedShapes(first: readonly (string | null)[], translation: readonly (string | null)[]): [number, number][] {
    const firstPlaces = first.flatMap((shape, index) => shape === null ? [] : [index])
    const translationPlaces = translation.flatMap((shape, index) => shape === null ? [] : [index])
    // lengths[row][column]: how many shapes line up from firstPlaces[row] and translationPlaces[column] on.
    const lengths = Array.from({ length: firstPlaces.length + 1 }, () => new Array<number>(translationPlaces.length + 1).fill(0))
    const lengthAt = (row: number, column: number) => lengths[row]?.[column] ?? 0

    for (let row = firstPlaces.length - 1; row >= 0; row--) {
        for (let column = translationPlaces.length - 1; column >= 0; column--) {
            const isSame = first[firstPlaces[row] ?? -1] === translation[translationPlaces[column] ?? -1]
            const cells = lengths[row]

            if (cells !== undefined) {
                cells[column] = isSame ? lengthAt(row + 1, column + 1) + 1 : Math.max(lengthAt(row + 1, column), lengthAt(row, column + 1))
            }
        }
    }
    const pairs: [number, number][] = []
    let row = 0
    let column = 0

    while (row < firstPlaces.length && column < translationPlaces.length) {
        const firstPlace = firstPlaces[row] ?? -1
        const translationPlace = translationPlaces[column] ?? -1

        if (first[firstPlace] === translation[translationPlace]) {
            pairs.push([firstPlace, translationPlace])
            row += 1
            column += 1
        } else if (lengthAt(row + 1, column) >= lengthAt(row, column + 1)) {
            row += 1
        } else {
            column += 1
        }
    }
    return pairs
}

/** Pairs the nodes of a stretch between two aligned ones that shape nothing, in order, kind by kind. */
function pairLooseNodes(first: readonly StoredNode[], translation: readonly StoredNode[], changes: Map<string, string>) {
    const loose = (nodes: readonly StoredNode[]) => nodes.filter(node => shapeOf(node) === null)
    const firstLoose = loose(first)
    const used = new Set<StoredNode>()

    for (const node of loose(translation)) {
        const partner = firstLoose.find(candidate => candidate.type === node.type && !used.has(candidate))

        if (partner !== undefined) {
            used.add(partner)
            changes.set(node.id, partner.id)
        }
    }
}

/** The options of two choices that give the same values, in order: the first not yet taken of each value. */
function pairOptions(first: StoredChoice, translation: StoredChoice, changes: Map<string, string>) {
    const used = new Set<string>()

    for (const option of translation.options) {
        const partner = first.options.find(candidate => candidate.valueId === option.valueId && !used.has(candidate.id))

        if (partner !== undefined) {
            used.add(partner.id)
            changes.set(option.id, partner.id)
        }
    }
}

/** The branches of two conditions, which test the same things in the same order since they lined up. */
function pairBranches(first: StoredConditionNode, translation: StoredConditionNode, changes: Map<string, string>) {
    translation.branches.forEach((branch, index) => {
        const partner = first.branches[index]

        if (partner !== undefined) {
            changes.set(branch.id, partner.id)
            pairLists(partner.nodes, branch.nodes, changes)
        }
    })
}

function pairShaped(first: StoredNode, translation: StoredNode, changes: Map<string, string>) {
    changes.set(translation.id, first.id)

    if (first.type === 'choice' && translation.type === 'choice') {
        pairOptions(first, translation, changes)
    } else if (first.type === 'condition' && translation.type === 'condition') {
        pairBranches(first, translation, changes)
    } else if (first.type === 'loop' && translation.type === 'loop') {
        pairLists(first.nodes, translation.nodes, changes)
    }
}

function pairLists(first: readonly StoredNode[], translation: readonly StoredNode[], changes: Map<string, string>) {
    const aligned = alignedShapes(first.map(shapeOf), translation.map(shapeOf))
    let firstStart = 0
    let translationStart = 0

    for (const [firstPlace, translationPlace] of aligned) {
        pairLooseNodes(first.slice(firstStart, firstPlace), translation.slice(translationStart, translationPlace), changes)
        pairShaped(first[firstPlace] as StoredNode, translation[translationPlace] as StoredNode, changes)
        firstStart = firstPlace + 1
        translationStart = translationPlace + 1
    }
    pairLooseNodes(first.slice(firstStart), translation.slice(translationStart), changes)
}

/** Each identifier of the translation's nodes, branches and options that lines up with one of the first language's, to that one. */
export function sharedIdChanges(first: readonly StoredNode[], translation: readonly StoredNode[]): IdChanges {
    const changes = new Map<string, string>()

    pairLists(first, translation, changes)
    return new Map([...changes].filter(([own, shared]) => own !== shared))
}

/** The nodes with their identifiers, and those of their branches and options, changed. */
export function withNodeIds(nodes: readonly StoredNode[], changes: IdChanges): StoredNode[] {
    const changed = (id: string) => changes.get(id) ?? id

    return nodes.map((node): StoredNode => {
        const renamed = { ...node, id: changed(node.id) }

        switch (renamed.type) {
            case 'choice':
                return { ...renamed, options: renamed.options.map(option => ({ ...option, id: changed(option.id) })) }
            case 'condition':
                return {
                    ...renamed,
                    branches: renamed.branches.map(branch => ({ ...branch, id: changed(branch.id), nodes: withNodeIds(branch.nodes, changes) })),
                }
            case 'loop':
                return { ...renamed, nodes: withNodeIds(renamed.nodes, changes) }
            default:
                return renamed
        }
    })
}

/**
 * The changes that give a translation the identifiers of the first language's nodes it lines up with. None when it
 * shares some already: those it shares were given by an earlier lining up, which an edit since may have moved.
 */
function firstLanguageIdChanges(first: readonly StoredNode[], translation: readonly StoredNode[]): IdChanges {
    const firstIds = new Set(nodeIdsIn(first))
    const sharesSome = nodeIdsIn(translation).some(id => firstIds.has(id))

    return sharesSome ? new Map<string, string>() : sharedIdChanges(first, translation)
}

/**
 * A translation's nodes with the identifiers of the first language's nodes they line up with: a translation
 * imported. One sharing some already is returned as it is.
 */
export function withFirstLanguageIds(first: readonly StoredNode[], translation: StoredNode[]): StoredNode[] {
    const changes = firstLanguageIdChanges(first, translation)

    return changes.size === 0 ? translation : withNodeIds(translation, changes)
}

/** Every identifier of nodes, branches and options in a list, those inside included. */
export function nodeIdsIn(nodes: readonly StoredNode[]): string[] {
    return nodes.flatMap(node => [
        node.id,
        ...node.type === 'choice' ? node.options.map(option => option.id) : [],
        ...node.type === 'condition' ? node.branches.flatMap(branch => [branch.id, ...nodeIdsIn(branch.nodes)]) : [],
        ...node.type === 'loop' ? nodeIdsIn(node.nodes) : [],
    ])
}

/**
 * Translations kept before the languages shared their identifiers: those sharing not one with the
 * first language's text take its identifiers where they line up. `changes` holds each
 * identifier changed, for the progress and saves that name it. A chapter whose translations already
 * share theirs is returned as it is.
 */
export function withTranslationsSharingIds(chapter: ChapterDocument): { chapter: ChapterDocument; changes: IdChanges } {
    const changes = new Map<string, string>()
    const translations = Object.fromEntries(Object.entries(chapter.translations ?? {}).map(([language, translation]) => {
        const own = firstLanguageIdChanges(chapter.nodes, translation.nodes)

        for (const [ownId, shared] of own) {
            changes.set(ownId, shared)
        }
        return [language, own.size === 0 ? translation : { ...translation, nodes: withNodeIds(translation.nodes, own) }]
    }))

    return changes.size === 0 ? { chapter, changes } : { chapter: { ...chapter, translations }, changes }
}

/**
 * An identifier kept in progress or a save, changed: a node's, or one made of a node's and more after a colon, as a
 * point of the map (`<choice>:<values>`) or a line an `[observe]` says (`<observation>:<place>`).
 */
export function changedId(id: string, changes: IdChanges): string {
    const exact = changes.get(id)

    if (exact !== undefined) {
        return exact
    }
    const colon = id.indexOf(':')
    const node = colon === -1 ? undefined : changes.get(id.slice(0, colon))

    return node === undefined ? id : `${node}${id.slice(colon)}`
}
