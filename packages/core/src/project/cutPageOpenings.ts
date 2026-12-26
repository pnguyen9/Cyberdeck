import type { ChapterDocument, ProjectDocument } from '../format/storyFormat'
import { flattenStoredNodes, innerListsOf } from '../format/storyNodes'
import { normalizeName } from '../format/names'
import { COUNTER_ROOM_BEFORE_3_18, possibleValues } from '../format/textValues'
import { pageJoiner } from '../export/exportText'
import type { ImportProblem } from '../importer/importTypes'
import { parseLine } from '../importer/parseLine'
import type { PageLayout } from '../pagination/paginate'

/** The name a narration looks like it gives the voice to, its dash missing: `Max HP` in `Max HP: 12.`. */
const speakerSuspectedIn = (text: string) => parseLine(text).problems.find(problem => problem.code === 'speakerWithoutDash')?.subject

/** The names suspected of speaking without their dash. A character's is left out: before one, a dash was most likely forgotten. */
function namesSuspected(problems: readonly ImportProblem[], project: ProjectDocument): string[] {
    const characters = new Set(project.characters.map(character => normalizeName(character.name)))
    const names = problems.flatMap(({ code, subject }) => code === 'speakerWithoutDash' && subject !== undefined ? [subject] : [])

    return [...new Set(names)].filter(name => !characters.has(normalizeName(name)))
}

/**
 * The names, among those `suspected`, that open a page of the documents only because the import cut a paragraph there.
 * In `Level 2! Max HP: 12.`, cut after its first sentence, the second page starts with `Max HP:`, which nobody wrote as
 * the start of a line.
 */
function openingsMadeByCuts(
    suspected: readonly string[],
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    layout: PageLayout,
    language: string,
): Set<string> {
    const joiners = [possibleValues(project), possibleValues(project, COUNTER_ROOM_BEFORE_3_18)].map(possible => pageJoiner(layout, language, possible))
    const lists = documents.flatMap(({ nodes }) =>
        [nodes, ...flattenStoredNodes(nodes).flatMap(node => innerListsOf(node).map(list => list.nodes))])

    return new Set(lists.flatMap(nodes => nodes.flatMap((node, index) => {
        const previous = nodes[index - 1]

        if (node.type !== 'page' || node.kind !== 'narration' || previous?.type !== 'page' || !suspected.some(name => node.text.startsWith(name))) {
            return []
        }
        const speaker = speakerSuspectedIn(node.text)

        return speaker !== undefined && joiners.some(joins => joins(previous, node)) ? [speaker] : []
    })))
}

/** The problems of a text written over the documents, but the dashes missing where the import itself cut their pages. */
export function withoutCutPageOpenings(
    problems: ImportProblem[],
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    layout: PageLayout,
    language: string,
): ImportProblem[] {
    const suspected = namesSuspected(problems, project)

    if (suspected.length === 0) {
        return problems
    }
    const openings = openingsMadeByCuts(suspected, project, documents, layout, language)

    return problems.filter(problem => problem.code !== 'speakerWithoutDash' || !openings.has(problem.subject ?? ''))
}
