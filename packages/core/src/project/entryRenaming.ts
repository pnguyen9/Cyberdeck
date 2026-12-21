import { withFormerNamesOf } from '../format/formerNames'
import { namesFoeStat } from '../format/foeCounters'
import { normalizeName } from '../format/names'
import { mapInnerLists } from '../format/storyNodes'
import {
    CLOCK_COUNTERS,
    type ChapterDocument,
    type Counter,
    type Decision,
    type DungeonMark,
    type ProjectDocument,
    type StoredDungeon,
    type StoredNode,
} from '../format/storyFormat'
import { omit } from '../shared/omit'
import { placeholderName, readAgreement } from '../format/grammaticalGender'
import { pageWithPlaceholders, withPlaceholders, type PlaceholderReplacement } from '../format/textValues'
import { nameReadsAs } from './nameReading'

/**
 * Renaming a counter, a decision or a decision's value in the editor. The story's tags name them by identifier, so
 * those follow on their own; the texts showing a counter or a decision, `{Trust}`, name it as written and are written
 * again. The old name joins the entry's former names, by which a save made before still finds it.
 */

/** What is renamed: a counter, a decision, or one of a decision's values. */
export type RenamedEntry = { kind: 'counter'; id: string } | { kind: 'decision'; id: string } | { kind: 'value'; decisionId: string; id: string }

/** What else bears a name a counter or a decision would take, or another value of the decision a value would. */
export type NameHolder = 'counter' | 'decision' | 'list' | 'askedName' | 'clock' | 'foeCounter' | 'value'

export type RenameProblem =
    | { code: 'empty' }
    /** The name does not read back as written in the tags that would name it: `Trust = 2`, `Gold]`. */
    | { code: 'invalid' }
    | { code: 'taken'; holder: NameHolder }
    /** Another entry bore that name before its renaming: a save made then would give it its value. */
    | { code: 'formerlyTaken'; currentName: string }

/** A name as the entry keeps it: trimmed, its spaces each one. */
export const cleanName = (written: string) => written.trim().replace(/\s+/g, ' ')

const isNamed = (entry: { name: string }, wanted: string) => normalizeName(entry.name) === wanted
const wasNamed = (entry: { formerNames?: string[] }, wanted: string) => (entry.formerNames ?? []).some(former => normalizeName(former) === wanted)

/** The entry renamed, as the project holds it: a counter, a decision, or a value with its decision. */
function renamedOf(project: ProjectDocument, entry: RenamedEntry): { name: string; formerNames?: string[] } | undefined {
    if (entry.kind === 'counter') {
        return project.counters.find(counter => counter.id === entry.id)
    }

    if (entry.kind === 'decision') {
        return project.decisions.find(decision => decision.id === entry.id)
    }
    return project.decisions.find(decision => decision.id === entry.decisionId)?.values.find(value => value.id === entry.id)
}

/** What bears the name among what `{…}` and the tags name, other than the entry itself. */
function holderOf(project: ProjectDocument, entry: RenamedEntry, wanted: string): NameHolder | null {
    const others = (entries: readonly { id: string; name: string }[]) =>
        entries.some(candidate => candidate.id !== entry.id && isNamed(candidate, wanted))

    if (entry.kind === 'value') {
        const decision = project.decisions.find(candidate => candidate.id === entry.decisionId)

        return others(decision?.values ?? []) ? 'value' : null
    }
    const statNames = new Set((project.foeStats ?? []).flatMap(stats => stats.stats.map(stat => normalizeName(stat.name))))
    const holders: [NameHolder, boolean][] = [
        ['counter', others(project.counters)],
        ['decision', others(project.decisions)],
        ['list', others(project.lists ?? [])],
        ['askedName', others(project.askedNames)],
        ['clock', CLOCK_COUNTERS.some(clock => isNamed(clock, wanted))],
        ['foeCounter', namesFoeStat(statNames, wanted)],
    ]

    return holders.find(([, holds]) => holds)?.[0] ?? null
}

/** Another entry that bore the name once: a counter or a decision for those, another value of the decision for a value. */
function formerBearerOf(project: ProjectDocument, entry: RenamedEntry, wanted: string): string | null {
    const candidates: readonly { id: string; name: string; formerNames?: string[] }[] = entry.kind === 'value'
        ? project.decisions.find(decision => decision.id === entry.decisionId)?.values ?? []
        : [...project.counters, ...project.decisions, ...project.lists ?? [], ...project.askedNames]

    return candidates.find(candidate => candidate.id !== entry.id && wasNamed(candidate, wanted))?.name ?? null
}

/** Why the entry cannot take the name, or null when it can. The name it bears already, case aside, it can. */
export function renameProblem(project: ProjectDocument, entry: RenamedEntry, written: string): RenameProblem | null {
    const name = cleanName(written)
    const wanted = normalizeName(name)

    if (name === '') {
        return { code: 'empty' }
    }

    if (!nameReadsAs(entry.kind, name)) {
        return { code: 'invalid' }
    }
    const holder = holderOf(project, entry, wanted)

    if (holder !== null) {
        return { code: 'taken', holder }
    }
    const formerBearer = formerBearerOf(project, entry, wanted)

    return formerBearer === null ? null : { code: 'formerlyTaken', currentName: formerBearer }
}

/** The `{…}` naming `from` written with `to`, an agreement's forms kept, `{Aim: ébloui | éblouie}`; the others and `{{` as they are. */
function placeholderRenaming(from: string, to: string): PlaceholderReplacement {
    const wanted = normalizeName(from)

    return (placeholder, written) => {
        if (written === undefined || normalizeName(placeholderName(written)) !== wanted) {
            return placeholder
        }
        return readAgreement(written) === null ? `{${to}}` : `{${to}${written.slice(written.indexOf(':'))}}`
    }
}

/** A node with the texts it shows written again: a page's, its options', a grid's caption, a gauge's name, an observation's line. */
function nodeRenamed(node: StoredNode, replace: PlaceholderReplacement): StoredNode {
    const text = (written: string) => withPlaceholders(written, replace)

    switch (node.type) {
        case 'page':
            return pageWithPlaceholders(node, replace)
        case 'choice':
            return { ...node, options: node.options.map(option => ({ ...option, text: text(option.text) })) }
        case 'grid':
            return node.caption === undefined ? node : { ...node, caption: text(node.caption) }
        case 'gauge':
            return node.shown?.label == null ? node : { ...node, shown: { ...node.shown, label: text(node.shown.label) } }
        case 'observe':
            return node.otherwise === undefined ? node : { ...node, otherwise: text(node.otherwise) }
        default:
            return mapInnerLists(node, list => list.nodes.map(inner => nodeRenamed(inner, replace)))
    }
}

/** The document with its texts written again, in every language. Itself when nothing changes. */
function documentRenamed(document: ChapterDocument, replace: PlaceholderReplacement): ChapterDocument {
    const nodes = (list: readonly StoredNode[]) => list.map(node => nodeRenamed(node, replace))
    const translations = document.translations === undefined ? {} : {
        translations: Object.fromEntries(Object.entries(document.translations)
            .map(([language, translation]) => [language, { ...translation, nodes: nodes(translation.nodes) }])),
    }
    const renamed = { ...document, nodes: nodes(document.nodes), ...translations }

    return JSON.stringify(renamed) === JSON.stringify(document) ? document : renamed
}

const linesRenamed = (line: Record<string, string> | undefined, replace: PlaceholderReplacement) => line === undefined ? {} : {
    line: Object.fromEntries(Object.entries(line).map(([language, written]) => [language, withPlaceholders(written, replace)])),
}

/** A dungeon's lines, said as the party arrives or steps, written again. */
function dungeonRenamed(dungeon: StoredDungeon, replace: PlaceholderReplacement): StoredDungeon {
    const mark = (written: DungeonMark): DungeonMark => ({ ...written, ...linesRenamed(written.line, replace) })

    return {
        ...dungeon,
        marks: dungeon.marks.map(mark),
        ...dungeon.everyStep === undefined ? {} : { everyStep: { ...dungeon.everyStep, ...linesRenamed(dungeon.everyStep.line, replace) } },
    }
}

/** The project with the entry named `name`, keeping `formerNames` as given. */
function withEntryNamed(project: ProjectDocument, entry: RenamedEntry, name: string, formerNames: (previous: Renamable) => string[] | undefined) {
    const named = <Entry extends Renamable & { id: string }>(candidate: Entry): Entry => {
        const kept = formerNames(candidate)

        return { ...omit(candidate, 'formerNames'), name, ...kept === undefined || kept.length === 0 ? {} : { formerNames: kept } } as Entry
    }
    const counter = (candidate: Counter) => candidate.id === entry.id && entry.kind === 'counter' ? named(candidate) : candidate
    const decision = (candidate: Decision): Decision => {
        if (entry.kind === 'decision') {
            return candidate.id === entry.id ? named(candidate) : candidate
        }
        return entry.kind === 'value' && candidate.id === entry.decisionId
            ? { ...candidate, values: candidate.values.map(value => value.id === entry.id ? named(value) : value) }
            : candidate
    }

    return { ...project, counters: project.counters.map(counter), decisions: project.decisions.map(decision) }
}

interface Renamable {
    name: string
    formerNames?: string[]
}

/** The project's texts and dungeon lines naming `from` in a `{…}` written with `to`; values are named by no `{…}`. */
function textsRenamed(project: ProjectDocument, documents: readonly ChapterDocument[], entry: RenamedEntry, from: string, to: string) {
    if (entry.kind === 'value') {
        return { project, documents: [] }
    }
    const replace = placeholderRenaming(from, to)
    const dungeons = project.dungeons?.map(dungeon => dungeonRenamed(dungeon, replace))
    const renamedProject = dungeons === undefined ? project : { ...project, dungeons }

    return {
        project: renamedProject,
        documents: documents.flatMap(document => {
            const renamed = documentRenamed(document, replace)

            return renamed === document ? [] : [renamed]
        }),
    }
}

/** A renaming done, as its undo needs it: the entry, the names it went from and to, and its former names before. */
export interface Renaming {
    entry: RenamedEntry
    from: string
    to: string
    formerNamesBefore?: string[]
}

/**
 * The project with the entry renamed, its old name among its former names (a name it bore before taken off them), and
 * the documents whose texts changed, every language in them. Check `renameProblem` first.
 */
export function renameEntry(
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    entry: RenamedEntry,
    written: string,
    now: string,
): { project: ProjectDocument; documents: ChapterDocument[]; renaming: Renaming } | null {
    const renamed = renamedOf(project, entry)

    if (renamed === undefined) {
        return null
    }
    const to = cleanName(written)
    const named = withEntryNamed(project, entry, to, previous => withFormerNamesOf<Renamable>({ name: to }, previous).formerNames)
    const texts = textsRenamed(named, documents, entry, renamed.name, to)
    const renaming = { entry, from: renamed.name, to, ...renamed.formerNames === undefined ? {} : { formerNamesBefore: renamed.formerNames } }

    return { project: { ...texts.project, updatedAt: now }, documents: texts.documents.map(document => ({ ...document, updatedAt: now })), renaming }
}

/** The project as before a renaming: the entry's name and former names, and the dungeon lines naming it. */
export function withRenamingUndone(project: ProjectDocument, renaming: Renaming, now: string): ProjectDocument {
    const named = withEntryNamed(project, renaming.entry, renaming.from, () => renaming.formerNamesBefore)

    return { ...textsRenamed(named, [], renaming.entry, renaming.to, renaming.from).project, updatedAt: now }
}
