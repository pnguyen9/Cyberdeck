import type { StatsNamed } from '../format/foeCounters'
import type { KnownDungeon, KnownNames } from '../importer/knownNames'
import { dungeonsOf, lettersDrawn } from '../format/dungeons'
import type { ChapterDocument, DefinitionKind, ProjectDocument } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import type { StoryWords } from '../storyboard/storyWords'
import { homeOf, indexNames, placeDescriber } from './nameIndex'

/** What an edit or an import writes over: a whole chapter, or a node of it with all it holds. */
export interface ReplacedPart {
    documentId: string
    nodeId?: string
}

/**
 * Where the project's names live: all of its documents, the words that name their places in the
 * editor's language, and the part that `replacing` writes over.
 */
export interface NamePlaces {
    documents: readonly ChapterDocument[]
    words: StoryWords
    replacing?: ReplacedPart
}

/**
 * The project's names as an import may use them. Given the places:
 * - each decision, counter and style says where it is declared. It says nothing when it is declared
 *   in the project's definitions or in the part replaced, where a new declaration may take its place;
 * - each decision says which of its values are used elsewhere, which a new declaration must keep.
 */
export function knownNamesFor(project: ProjectDocument, places?: NamePlaces): KnownNames {
    const endings = project.endings.map(ending => ending.name)
    const memories = project.memories.map(memory => memory.name)
    const dungeons = knownDungeons(project, places?.documents ?? [])

    if (places === undefined) {
        return {
            decisions: project.decisions.map(decision => ({
                name: decision.name,
                values: decision.values.map(value => value.name),
                declaredIn: '',
            })),
            counters: project.counters.map(counter => ({
                name: counter.name,
                declaredIn: '',
                ...(counter.decimals === undefined ? {} : { decimals: counter.decimals }),
                ...(counter.clock === undefined ? {} : { clock: true }),
            })),
            askedNames: project.askedNames.map(asked => asked.name),
            lists: (project.lists ?? []).map(list => list.name),
            endings,
            memories,
            dungeons,
            styles: project.styles.map(style => style.name),
            foeStats: foeStatsNamed(project),
        }
    }
    const { documents, words, replacing } = places
    const replacedDocument = documents.find(document => document.id === replacing?.documentId)
    const replacedNodes = replacing?.nodeId === undefined || replacedDocument === undefined
        ? null
        : flattenStoredNodes(flattenStoredNodes(replacedDocument.nodes).filter(node => node.id === replacing.nodeId))
    const replacedNodeIds = replacedNodes === null ? null : new Set(replacedNodes.map(node => node.id))
    const isReplaced = (documentId: string, nodeId: string | null) => documentId === replacing?.documentId
        && (replacedNodeIds === null || (nodeId !== null && replacedNodeIds.has(nodeId)))
    const placeOf = placeDescriber(documents, project, words)
    const index = indexNames(project, documents)
    const namesByKey = new Map(index.map(name => [`${name.kind}:${name.id}`, name]))
    const declaredIn = (kind: DefinitionKind, id: string): string | null => {
        const name = namesByKey.get(`${kind}:${id}`)
        const home = name === undefined ? null : homeOf(name, project)

        return home?.type === 'chapter' && !isReplaced(home.documentId, home.nodeId) ? placeOf(home.documentId, home.nodeId) : null
    }

    return {
        decisions: project.decisions.map(decision => {
            const uses = namesByKey.get(`decision:${decision.id}`)?.uses ?? []
            const usedValueIds = new Set(
                uses
                    .filter(entry => entry.role !== 'declared' && entry.valueId !== undefined && !isReplaced(entry.documentId, entry.nodeId))
                    .map(entry => entry.valueId),
            )

            return {
                name: decision.name,
                values: decision.values.map(value => value.name),
                declaredIn: declaredIn('decision', decision.id),
                ...(decision.implicit === true ? { implicit: true } : {}),
                usedValues: decision.values.filter(value => usedValueIds.has(value.id)).map(value => value.name),
            }
        }),
        counters: project.counters.map(counter => ({
            name: counter.name,
            declaredIn: declaredIn('counter', counter.id),
            ...(counter.implicit === true ? { implicit: true } : {}),
            ...(counter.decimals === undefined ? {} : { decimals: counter.decimals }),
            ...(counter.clock === undefined ? {} : { clock: true }),
        })),
        askedNames: project.askedNames.map(asked => asked.name),
        lists: (project.lists ?? []).map(list => list.name),
        endings,
        memories,
        dungeons,
        styles: project.styles.map(style => ({
            name: style.name,
            declaredIn: declaredIn('style', style.id),
            ...(style.implicit === true ? { implicit: true } : {}),
        })),
        foeStats: foeStatsNamed(project),
    }
}

/** The project's stats of foes by the characters' names, those of characters missing from the story left out. */
function foeStatsNamed(project: ProjectDocument): StatsNamed[] {
    return (project.foeStats ?? []).flatMap(stats => {
        const character = project.characters.find(candidate => candidate.id === stats.characterId)

        return character === undefined ? [] : [{ character: character.name, stats: stats.stats.map(stat => stat.name) }]
    })
}

/** The project's dungeons, with the letters their maps draw and those the walks of the documents start on. */
function knownDungeons(project: ProjectDocument, documents: readonly ChapterDocument[]): KnownDungeon[] {
    const walks = documents.flatMap(document => flattenStoredNodes(document.nodes)).flatMap(node => node.type === 'walk' ? [node] : [])

    return dungeonsOf(project).map(dungeon => ({
        name: dungeon.name,
        letters: lettersDrawn(dungeon.rows),
        startLetters: walks.flatMap(walk => walk.dungeonId === dungeon.id && walk.from !== undefined ? [walk.from.letter] : []),
        rows: dungeon.rows,
        doorLetters: dungeon.marks.flatMap(mark => mark.door === undefined ? [] : [mark.letter]),
    }))
}
