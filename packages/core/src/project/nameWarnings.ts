import { dungeonsOf } from '../format/dungeons'
import type { ProjectDocument } from '../format/storyFormat'
import { normalizeName } from '../format/names'
import { RESERVED_STYLE_NAMES } from '../format/textStyles'
import type { IndexedName, NameKind, UseRole } from './nameUses'
import { shownWhen } from './projectEdits'

const RESERVED_NAMES: ReadonlySet<string> = new Set(Object.values(RESERVED_STYLE_NAMES))

export type NameWarningCode =
    | 'declaredNeverUsed'
    | 'testedNeverGiven'
    | 'valueTestedNeverGiven'
    | 'givenNeverTested'
    | 'valueGivenNeverTested'
    | 'counterTestedNeverChanged'
    | 'counterChangedNeverTested'
    | 'memoryTestedNeverRemembered'
    | 'memoryNeverTested'
    | 'endingNeverReached'
    | 'styleNeverUsed'
    | 'sceneNeverPlayed'
    | 'dungeonNeverWalked'

/**
 * What looks forgotten, as an IDE would point it out. A `warning` changes how the story plays, such
 * as a condition that never holds or an ending no player reaches. A `notice` is only unused.
 */
export interface NameWarning {
    severity: 'warning' | 'notice'
    code: NameWarningCode
    name: IndexedName
    /** The value concerned, for a decision. */
    valueName?: string
}

/** What the checks of a name read beside its uses: the project, and the nodes no path reaches. */
interface WarningContext {
    project: ProjectDocument
    unreachableIds: ReadonlySet<string>
}

type NameCheck = (name: IndexedName, context: WarningContext) => NameWarning[]

function has(name: IndexedName, ...roles: UseRole[]): boolean {
    return name.uses.some(entry => roles.includes(entry.role))
}

function usedBeyondDeclaration(name: IndexedName): boolean {
    return name.uses.some(entry => entry.role !== 'declared')
}

/** Whether the player reads what the name holds: a text or the stage shows it, or their Journal. */
function isShown(name: IndexedName, project: ProjectDocument): boolean {
    return has(name, 'shown') || shownWhen(project, name.id) !== null
}

/**
 * Whether the values of a decision given and not tested still matter: the player reads them, a place takes whichever
 * the decision holds, or, for a decision holding one value, the tests or an `[else]` tell the value from the others.
 */
function untestedValuesMatter(name: IndexedName, project: ProjectDocument, givenIds: ReadonlySet<string>, testedIds: ReadonlySet<string>): boolean {
    if (isShown(name, project) || name.uses.some(entry => entry.readWhole === true)) {
        return true
    }

    if (project.decisions.find(candidate => candidate.id === name.id)?.multiple === true) {
        return false
    }
    // `> No = No` tested and `> Yes = Yes` left: the one value left is what the tests failing means. A test of a value
    // never given is likelier a name misspelt.
    const isOneLeft = [...givenIds].filter(valueId => !testedIds.has(valueId)).length === 1 && [...testedIds].every(valueId => givenIds.has(valueId))

    return isOneLeft || name.uses.some(entry => entry.role === 'tested' && entry.withElse === true)
}

/** The values of a decision given but never tested, or tested but never given. */
function valueWarnings(name: IndexedName, project: ProjectDocument, isGiven: boolean): NameWarning[] {
    const warnings: NameWarning[] = []
    const decision = project.decisions.find(candidate => candidate.id === name.id)
    const valueIdsOf = (...roles: UseRole[]) => new Set(name.uses.filter(entry => roles.includes(entry.role)).flatMap(entry => entry.valueId ?? []))
    const givenValueIds = valueIdsOf('chosen', 'set')
    const testedValueIds = valueIdsOf('tested')
    const isForgettable = has(name, 'tested') && !untestedValuesMatter(name, project, givenValueIds, testedValueIds)

    for (const value of decision?.values ?? []) {
        if (isGiven && testedValueIds.has(value.id) && !givenValueIds.has(value.id)) {
            warnings.push({ severity: 'warning', code: 'valueTestedNeverGiven', name, valueName: value.name })
        }

        // A decision tested as a whole may still have values nothing tests: an option renamed, a value left over.
        if (isForgettable && givenValueIds.has(value.id) && !testedValueIds.has(value.id)) {
            warnings.push({ severity: 'notice', code: 'valueGivenNeverTested', name, valueName: value.name })
        }
    }
    return warnings
}

const decisionWarnings: NameCheck = (name, { project }) => {
    // Which way out the party took matters only where the story asks: a dungeon's decision may go untested,
    // and a dungeon nobody walks says so itself.
    const isDungeonsOwn = dungeonsOf(project).some(dungeon => dungeon.decisionId === name.id)

    if (isDungeonsOwn && !usedBeyondDeclaration(name)) {
        return []
    }

    if (!usedBeyondDeclaration(name)) {
        return [{ severity: 'notice', code: 'declaredNeverUsed', name }]
    }
    const isGiven = has(name, 'chosen', 'set')

    if (has(name, 'tested') && !isGiven) {
        return [{ severity: 'warning', code: 'testedNeverGiven', name }]
    }
    const wholeWarnings: NameWarning[] = isGiven && !isDungeonsOwn && !has(name, 'tested') && !isShown(name, project)
        ? [{ severity: 'notice', code: 'givenNeverTested', name }]
        : []

    return [...wholeWarnings, ...valueWarnings(name, project, isGiven)]
}

const counterWarnings: NameCheck = (name, { project }) => {
    // The player's clock changes its counters, `hour` or `time away`: nothing in the story does.
    if (project.counters.some(counter => counter.id === name.id && counter.clock !== undefined)) {
        return []
    }

    if (!usedBeyondDeclaration(name)) {
        return [{ severity: 'notice', code: 'declaredNeverUsed', name }]
    }

    if (!has(name, 'changed')) {
        // Shown, copied or compared with, and never changed, it gives what it starts at: nothing forgotten.
        const isTestedItself = name.uses.some(entry => entry.role === 'tested' && entry.readWhole !== true)

        return isTestedItself ? [{ severity: 'warning', code: 'counterTestedNeverChanged', name }] : []
    }
    return has(name, 'tested') || isShown(name, project) ? [] : [{ severity: 'notice', code: 'counterChangedNeverTested', name }]
}

const memoryWarnings: NameCheck = name => {
    if (!has(name, 'remembered')) {
        return [{ severity: 'warning', code: 'memoryTestedNeverRemembered', name }]
    }
    return has(name, 'tested') ? [] : [{ severity: 'notice', code: 'memoryNeverTested', name }]
}

const endingWarnings: NameCheck = (name, { unreachableIds }) => {
    const reached = name.uses.filter(entry => entry.role === 'reached')
    const neverReached = reached.every(entry => entry.nodeId !== null && unreachableIds.has(entry.nodeId))

    return neverReached ? [{ severity: 'warning', code: 'endingNeverReached', name }] : []
}

const styleWarnings: NameCheck = name => {
    // The reserved styles are drawn on title cards and the end screen, not on pages.
    const isUnused = !has(name, 'used') && !RESERVED_NAMES.has(normalizeName(name.name))

    return isUnused ? [{ severity: 'notice', code: 'styleNeverUsed', name }] : []
}

const sceneWarnings: NameCheck = (name, { unreachableIds }) => {
    const isPlayed = name.uses.some(entry => entry.role === 'played' && (entry.nodeId === null || !unreachableIds.has(entry.nodeId)))

    return isPlayed ? [] : [{ severity: 'warning', code: 'sceneNeverPlayed', name }]
}

const dungeonWarnings: NameCheck = (name, { unreachableIds }) => {
    const isWalked = name.uses.some(entry => entry.role === 'walked' && entry.nodeId !== null && !unreachableIds.has(entry.nodeId))

    return isWalked ? [] : [{ severity: 'notice', code: 'dungeonNeverWalked', name }]
}

const NAME_CHECKS: Record<NameKind, NameCheck> = {
    decision: decisionWarnings,
    counter: counterWarnings,
    memory: memoryWarnings,
    ending: endingWarnings,
    style: styleWarnings,
    scene: sceneWarnings,
    dungeon: dungeonWarnings,
}

export function nameWarnings(
    index: readonly IndexedName[],
    project: ProjectDocument,
    flow: { unreachableIds: ReadonlySet<string> },
): NameWarning[] {
    const context: WarningContext = { project, unreachableIds: flow.unreachableIds }

    return index.flatMap(name => NAME_CHECKS[name.kind](name, context))
}
