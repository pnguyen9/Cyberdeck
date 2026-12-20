import { createHash } from 'node:crypto'
import { identifierWithChanges, required, withFormerNamesOf, type ChapterDocument, type ProjectDocument } from '@cyberdeck/core'

/**
 * Identifiers that depend on what they name, not on the order things were made in. Saves point at a
 * chapter and a page by identifier, so a sample whose text is edited must keep the identifiers of what
 * it did not edit: the importer's own are a counter's, which an inserted line moves for every later one.
 *
 * - the entries of the project (decisions and their values, counters, characters and their
 *   expressions, backgrounds, music, files…) are named after their names, in their kind;
 * - chapters and scenes are named after their titles;
 * - pages, branches and options are named after their chapter and a short hash of their own content
 *   (what they hold apart from the pages inside them), with a number for the repeats of one chapter.
 *
 * An entry renamed keeps the identifier of its previous name when the sample says so (`PreviousNames`),
 * so that saves made before the renaming still find it.
 */

/**
 * The names entries had before they were renamed, by where they are listed (`counters`, `decisions`…):
 * `{ counters: { 'To hit': 'ToHit' } }` keeps `counters-tohit` for the counter now named `To hit`.
 * An entry listed inside another, a decision's value, goes under the identifier of the one holding it:
 * `{ 'decisions-bargain': { 'Cat portrait': 'Portrait' } }` keeps `decisions-bargain-portrait` for that
 * decision's value alone, where a value of the same name in another decision keeps its own.
 */
export type PreviousNames = Readonly<Record<string, Readonly<Record<string, string>>>>

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const isRecord = (value: unknown): value is { [key: string]: Json } => typeof value === 'object' && value !== null && !Array.isArray(value)
const isIdentified = (value: unknown) => isRecord(value) && typeof value.id === 'string'
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 8)

/**
 * Letters and digits of a name, in lower case and without accents, joined by hyphens, short enough
 * for the longest identifier to fit in 100 characters.
 */
export function slugOf(name: string, fallback: unknown): string {
    const slug = name
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28)
        .replace(/-+$/, '')

    return slug === '' ? hashOf(fallback) : slug
}

/**
 * Every value of a document, replaced if it is an identifier changed: strings, and the keys of records, those made of
 * other identifiers included (a foe card's counter, `HP of Rat A`).
 */
function replaced(value: Json, changes: ReadonlyMap<string, string>): Json {
    if (typeof value === 'string') {
        return identifierWithChanges(value, changes)
    }

    if (Array.isArray(value)) {
        return value.map(item => replaced(item, changes))
    }

    if (isRecord(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [identifierWithChanges(key, changes), replaced(item, changes)]))
    }
    return value
}

/** The entries of an object that are themselves objects with an identifier, or arrays of them: where identifiers are made. */
function identified(value: Json): Array<{ key: string; item: { [key: string]: Json } & { id: string } }> {
    if (!isRecord(value)) {
        return []
    }
    return Object.entries(value).flatMap(([key, child]) => {
        const items = Array.isArray(child) ? child : [child]

        return items.flatMap(item => isIdentified(item) ? [{ key, item: item as { [key: string]: Json } & { id: string } }] : [])
    })
}

/** The identifiers the project's entries and the chapters would have, by the identifier they have. */
function namedChanges(project: ProjectDocument, chapters: readonly ChapterDocument[], previousNames: PreviousNames): Map<string, string> {
    const changes = new Map<string, string>()
    const taken = new Set<string>([project.id])
    const claim = (old: string, wanted: string) => {
        let identifier = wanted

        for (let number = 2; taken.has(identifier); number++) {
            identifier = `${wanted}-${String(number)}`
        }
        taken.add(identifier)
        changes.set(old, identifier)
        return identifier
    }
    const visit = (parent: { [key: string]: Json }, parentIdentifier: string | null) => {
        for (const { key, item } of identified(parent)) {
            const { id, ...content } = item
            const current = [item.name, item.fileName, item.title].find((value): value is string => typeof value === 'string')
            const label = current === undefined ? undefined : (previousNames[parentIdentifier ?? key] ?? previousNames[key])?.[current] ?? current
            const own = claim(id, `${parentIdentifier ?? key}-${slugOf(label ?? '', content)}`)

            visit(item, own)
        }

        // A record without an identifier, such as a dungeon's every step, holds entries too: named after the entry holding it and its key.
        for (const [key, child] of Object.entries(parent)) {
            if (isRecord(child) && !isIdentified(child) && parentIdentifier !== null) {
                visit(child, `${parentIdentifier}-${slugOf(key, key)}`)
            }
        }
    }

    visit(project as unknown as { [key: string]: Json }, null)

    for (const [ids, kind] of [[project.chapterOrder, 'chapter'], [project.sceneOrder, 'scene']] as const) {
        for (const chapterId of ids) {
            const chapter = required(chapters.find(candidate => candidate.id === chapterId), `chapter ${chapterId}`)

            claim(chapterId, `${kind}-${slugOf(chapter.title ?? '', chapter.nodes)}`)
        }
    }
    return changes
}

/** The pages, branches and options of a chapter, in reading order, with the content that is theirs alone. */
function* partsOf(value: Json): Generator<{ [key: string]: Json } & { id: string }> {
    for (const { item } of identified(value)) {
        yield item
        yield* partsOf(item)
    }
}

/**
 * The identifiers of a chapter's pages, branches and options, in its first language then in each translation: the
 * chapter's, the translation's language, a hash of what they hold, a number for repeats. A translation's part sharing
 * its identifier with one of the first language's shares the first language's stable one.
 */
function partChanges(chapter: ChapterDocument): Map<string, string> {
    const changes = new Map<string, string>()
    const texts = [
        { prefix: chapter.id, nodes: chapter.nodes },
        ...Object.entries(chapter.translations ?? {}).map(([language, translation]) => ({ prefix: `${chapter.id}-${language}`, nodes: translation.nodes })),
    ]

    for (const { prefix, nodes } of texts) {
        const seen = new Map<string, number>()

        for (const part of partsOf({ nodes } as unknown as Json)) {
            const { id, ...own } = part

            // A translation's part sharing the identifier of the first language's it lines up with keeps sharing it.
            if (changes.has(id)) {
                continue
            }
            // What the part holds, without the parts inside it: editing a page leaves the choice around it as it was.
            const shallow = Object.fromEntries(
                Object.entries(own).filter(([, value]) => !(Array.isArray(value) ? value : [value]).some(isIdentified)),
            )
            const key = hashOf(shallow)
            const count = (seen.get(key) ?? 0) + 1

            seen.set(key, count)
            changes.set(id, `${prefix}-${key}${count === 1 ? '' : `-${String(count)}`}`)
        }
    }
    return changes
}

/**
 * The project and its chapters and scenes with stable identifiers, and what each file's was before
 * (`assetIds`: new to old, to read the files by). The project's own identifier stays; an entry renamed
 * in `previousNames` keeps the one of its previous name.
 */
export function withStableIds(
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    previousNames: PreviousNames = {},
): { project: ProjectDocument; documents: ChapterDocument[]; assetIds: Map<string, string> } {
    const named = namedChanges(project, documents, previousNames)
    const renamed = documents.map(document => replaced(document as unknown as Json, named) as unknown as ChapterDocument)
    const parts = renamed.map(partChanges)
    const everything = new Map([...named, ...parts.flatMap(changes => [...changes])])
    const result = {
        project: replaced(project as unknown as Json, everything) as unknown as ProjectDocument,
        documents: renamed.map(document => replaced(document as unknown as Json, everything) as unknown as ChapterDocument),
        assetIds: new Map(project.assets.map(asset => [required(named.get(asset.id), `name of asset ${asset.id}`), asset.id])),
    }
    // Within any string: an identifier made of others, a foe card's counter, holds one inside it.
    const leftover = JSON.stringify([result.project, result.documents]).match(new RegExp(`${project.id}-\\d+(?!\\d)`))

    if (leftover !== null) {
        throw new Error(`An identifier of the sample ${project.id} was not made stable: ${leftover[0]}`)
    }
    return result
}

/**
 * The project with each counter, decision, decision's value, list and name asked for listed in `previousNames` keeping its
 * earlier name among its `formerNames`, so that a save made under that name finds it. Read on the stable project, where a
 * decision's identifier is the key its values are listed under (`decisions-bargain`).
 */
export function withFormerNames(project: ProjectDocument, previousNames: PreviousNames = {}): ProjectDocument {
    const renamed = <Entry extends { name: string; formerNames?: string[] }>(entries: readonly Entry[], key: string): Entry[] =>
        entries.map(entry => {
            const previous = previousNames[key]?.[entry.name]

            return previous === undefined ? entry : withFormerNamesOf(entry, { name: previous })
        })

    return {
        ...project,
        counters: renamed(project.counters, 'counters'),
        decisions: renamed(project.decisions, 'decisions').map(decision => ({ ...decision, values: renamed(decision.values, decision.id) })),
        askedNames: renamed(project.askedNames, 'askedNames'),
        ...(project.lists === undefined ? {} : { lists: renamed(project.lists, 'lists') }),
    }
}
