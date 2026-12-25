import { decisionChoosingPicture, entriesNamedByValue } from '../format/valueTags'
import { placeholdersOfStoredNode } from '../format/textValues'
import { dungeonPictures, dungeonSounds, dungeonsOf, markConditions } from '../format/dungeons'
import { idsReadBy } from '../format/lists'
import { normalizeName } from '../format/names'
import {
    characterAimedAt,
    picturesLaidBy,
    withShown,
    type ChapterDocument,
    type ProjectDocument,
    type StageCommand,
    type StoredCondition,
    type StoredNode,
} from '../format/storyFormat'
import { commandsOf, flattenStoredNodes, testedIdsIn, valuePicturesOf } from '../format/storyNodes'
import { required } from '../shared/required'

/**
 * Names the text made by naming them, which it names no longer: a track replaced by another, a
 * background renamed, the values of options renamed since. They are left out of the project, unless
 * they hold something the author gave them (a file, the way a character was drawn looking), which
 * only the author may throw away.
 */
export type UnusedName =
    | {
        kind: 'character' | 'background' | 'music' | 'sound' | 'illustration' | 'video' | 'counter' | 'decision'
        id: string
        name: string
        isKept: boolean
    }
    | { kind: 'expression'; id: string; characterId: string; name: string; isKept: boolean }
    | { kind: 'decisionValue'; id: string; decisionId: string; name: string; isKept: false }

/**
 * Every name of the project that `documents` no longer use: those made by use alone (decisions and
 * counters nobody declared, and their values) and every entry of the stage. `isKept` marks those
 * holding a file or a setting of the author's.
 */
export function unusedNames(project: ProjectDocument, documents: readonly ChapterDocument[]): UnusedName[] {
    const used = new Set<string>()
    const useCommand = (command: StageCommand) => {
        // A picture chosen by a decision's value uses the pictures of all its values.
        entriesNamedByValue(command, project).forEach(id => used.add(id))
        const decisionId = decisionChoosingPicture(command)

        if (decisionId !== null) {
            used.add(decisionId)
        }

        switch (command.type) {
            case 'background':
                used.add(command.backgroundId)
                break
            case 'music':
                if (command.musicId !== null) {
                    used.add(command.musicId)
                }
                break
            case 'sound':
            case 'voice':
                used.add(command.soundId)
                break
            case 'illustration':
                if (command.illustrationId !== null) {
                    used.add(command.illustrationId)
                }
                break
            case 'video':
                used.add(command.videoId)
                break
            case 'enter':
            case 'expression':
                used.add(command.characterId)
                used.add(command.expressionId)
                break
            case 'exit':
            case 'move':
                used.add(command.characterId)
                break
        }
        const aimedAt = characterAimedAt(command)

        if (aimedAt !== undefined) {
            used.add(aimedAt)
        }

        for (const picture of picturesLaidBy(command)) {
            used.add(picture.characterId)
            used.add(picture.expressionId)
        }
    }
    const useCondition = (condition: StoredCondition | null | undefined): void => {
        if (condition == null) {
            return
        }

        switch (condition.type) {
            case 'is':
                used.add(condition.decisionId)
                used.add(condition.valueId)
                break
            case 'counter':
            case 'listItem':
            case 'listSize':
                testedIdsIn(condition).forEach(id => used.add(id))
                break
            case 'and':
            case 'or':
                condition.conditions.forEach(useCondition)
                break
        }
    }
    const useNode = (node: StoredNode) => {
        commandsOf(node).forEach(useCommand)
        valuePicturesOf(node, project.characters).forEach(({ expression }) => used.add(expression.id))
        walkingUses(project, node).forEach(id => used.add(id))
        listUses(node).forEach(id => used.add(id))

        switch (node.type) {
            case 'page':
                if (node.speakerId !== null) {
                    used.add(node.speakerId)
                }
                break
            case 'choice':
                used.add(node.decisionId)
                node.options.forEach(option => {
                    used.add(option.valueId)
                    useCondition(option.condition)
                })

                if (node.streetCharacterId !== undefined) {
                    used.add(node.streetCharacterId)
                }
                break
            case 'condition':
                node.branches.forEach(branch => useCondition(branch.condition))
                break
            case 'set':
                used.add(node.decisionId)
                used.add(node.valueId)
                break
            case 'askCode':
                used.add(node.decisionId)
                used.add(node.rightValueId)
                used.add(node.wrongValueId)
                break
            case 'unset':
                used.add(node.decisionId)

                if (node.valueId !== null) {
                    used.add(node.valueId)
                }
                break
            case 'count':
                used.add(node.counterId)

                if (node.from !== undefined) {
                    used.add(node.from.counterId)
                }
                break
            case 'grid':
                used.add(node.counterId)

                if (node.markCounterId !== undefined) {
                    used.add(node.markCounterId)
                }

                if (node.characterId !== null) {
                    used.add(node.characterId)
                }
                break
            case 'copy':
                used.add(node.decisionId)
                used.add(node.fromDecisionId)
                break
            case 'draw':
                used.add(node.decisionId)

                if (node.notInDecisionId !== null) {
                    used.add(node.notInDecisionId)
                }
                break
            case 'gauge':
                if (node.counterId !== null) {
                    used.add(node.counterId)
                }

                if (node.shown?.maximum.type === 'counter') {
                    used.add(node.shown.maximum.counterId)
                }

                if (node.shown?.characterId !== undefined) {
                    used.add(node.shown.characterId)
                }
                break
            case 'askNumber':
                used.add(node.counterId)

                for (const bound of [node.minimum, node.maximum]) {
                    if (bound?.type === 'counter') {
                        used.add(bound.counterId)
                    }
                }
                break
            case 'definition':
                used.add(node.definedId)
                break
        }
    }

    for (const document of documents) {
        useCondition(document.condition)
        flattenStoredNodes(document.nodes).forEach(useNode)
    }

    // A dungeon belongs to the definitions, which keep it with its decision, what its marks test, what its every step
    // changes, its pictures and sounds, its wall set and the counter its sight is read from.
    for (const dungeon of dungeonsOf(project)) {
        used.add(dungeon.decisionId)
        dungeon.marks.flatMap(mark => mark.wayOutValueId ?? []).forEach(valueId => used.add(valueId))
        markConditions(dungeon).forEach(useCondition)
        const pictureIds = dungeonPictures(dungeon, project.characters)
            .flatMap(picture => picture.kind === 'view' ? [picture.backgroundId] : [picture.characterId, picture.expressionId])

        dungeon.everyStep?.changes.forEach(useNode)

        for (const id of [...pictureIds, ...dungeonSounds(dungeon).map(sound => sound.soundId), dungeon.wallSetId, dungeon.sightFrom]) {
            if (id !== undefined) {
                used.add(id)
            }
        }
    }

    const unused: UnusedName[] = []
    const entries = (
        kind: 'background' | 'music' | 'sound' | 'illustration' | 'video',
        list: readonly { id: string; name: string; assetId: string | null; captionsAssetId?: string }[],
    ) => {
        for (const entry of list.filter(candidate => !used.has(candidate.id))) {
            unused.push({ kind, id: entry.id, name: entry.name, isKept: entry.assetId !== null || entry.captionsAssetId !== undefined })
        }
    }

    entries('background', project.backgrounds)
    entries('music', project.music)
    entries('sound', project.sounds)
    entries('illustration', project.illustrations)
    entries('video', project.videos)

    // A character whose pictures another shows is used, with all its pictures.
    for (const borrower of project.characters.filter(character => used.has(character.id) && character.picturesFrom !== undefined)) {
        used.add(required(borrower.picturesFrom))
        project.characters.find(character => character.id === borrower.picturesFrom)?.expressions.forEach(expression => used.add(expression.id))
    }

    for (const character of project.characters) {
        const hasFile = character.expressions.some(expression => expression.assetId !== null)

        if (!used.has(character.id)) {
            unused.push({
                kind: 'character',
                id: character.id,
                name: character.name,
                isKept: hasFile || character.drawnFacing !== null || character.nameColor !== undefined,
            })
            continue
        }

        for (const expression of character.expressions.filter(candidate => !used.has(candidate.id))) {
            unused.push({
                kind: 'expression',
                id: expression.id,
                characterId: character.id,
                name: expression.name,
                isKept: expression.assetId !== null,
            })
        }
    }

    // Declared decisions and counters keep their values: the author wrote them down.
    for (const decision of project.decisions.filter(candidate => candidate.implicit === true)) {
        if (!used.has(decision.id)) {
            unused.push({ kind: 'decision', id: decision.id, name: decision.name, isKept: false })
            continue
        }

        for (const value of decision.values.filter(candidate => !used.has(candidate.id))) {
            unused.push({ kind: 'decisionValue', id: value.id, decisionId: decision.id, name: value.name, isKept: false })
        }
    }
    // A clock's counter is used where the text shows it, `{hour}`, as well as where a condition tests it.
    const clockCounters = project.counters.filter(candidate => candidate.clock !== undefined)

    if (clockCounters.length > 0) {
        const shownNames = new Set(
            documents
                .flatMap(document => flattenStoredNodes(document.nodes))
                .flatMap(placeholdersOfStoredNode)
                .map(normalizeName),
        )

        clockCounters.filter(counter => shownNames.has(normalizeName(counter.name))).forEach(counter => used.add(counter.id))
    }

    for (const counter of project.counters.filter(candidate => candidate.implicit === true && !used.has(candidate.id))) {
        unused.push({ kind: 'counter', id: counter.id, name: counter.name, isKept: false })
    }
    return unused
}

/** The project without these names. Their files stay listed until `unusedAssetIds` lets them go. */
export function withoutNames(project: ProjectDocument, names: readonly UnusedName[]): ProjectDocument {
    if (names.length === 0) {
        return project
    }
    const removed = new Set(names.map(name => name.id))
    const kept = <Entry extends { id: string }>(list: readonly Entry[]) => list.filter(entry => !removed.has(entry.id))

    return {
        ...project,
        backgrounds: kept(project.backgrounds),
        music: kept(project.music),
        sounds: kept(project.sounds),
        illustrations: kept(project.illustrations),
        videos: kept(project.videos),
        characters: kept(project.characters).map(character => ({ ...character, expressions: kept(character.expressions) })),
        decisions: kept(project.decisions).map(decision => ({ ...decision, values: kept(decision.values) })),
        counters: kept(project.counters),
        shown: [...removed].reduce((shown, id) => withShown(shown, id, null), project.shown),
    }
}

/** What a node reading or changing a list names: the counters of its places, the values it writes, what it takes a value into. */
function listUses(node: StoredNode): string[] {
    switch (node.type) {
        case 'count':
            return idsReadBy(node.fromItem?.place ?? null, null)
        case 'list':
            return node.change.type === 'set' ? idsReadBy(node.change.place, node.change.value)
                : node.change.type === 'add' ? idsReadBy(null, node.change.value) : []
        case 'take':
            return [node.into.type === 'counter' ? node.into.counterId : node.into.decisionId]
        case 'grid':
            return [node.columnsFrom, node.rowsFrom].filter(id => id !== undefined)
        default:
            return []
    }
}

/** What a node moving the walk names: the dungeon values a `[stop walking]` gives, the dungeon a `[place party]` places in. */
function walkingUses(project: ProjectDocument, node: StoredNode): string[] {
    switch (node.type) {
        case 'stopWalking':
            return dungeonValuesNamed(project, node.value)
        case 'placeParty':
            return [node.dungeonId]
        default:
            return []
    }
}

/** The values of the dungeons' decisions named like the value a `[stop walking]` gives: those it may give. */
function dungeonValuesNamed(project: ProjectDocument, valueName: string): string[] {
    const decisionIds = new Set(dungeonsOf(project).map(dungeon => dungeon.decisionId))

    return project.decisions.filter(decision => decisionIds.has(decision.id))
        .flatMap(decision => decision.values.filter(value => normalizeName(value.name) === normalizeName(valueName)).map(value => value.id))
}
