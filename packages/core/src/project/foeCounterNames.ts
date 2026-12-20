import type { ChapterDocument, ProjectDocument } from '../format/storyFormat'
import { normalizeName } from '../format/names'
import { flattenStoredNodes } from '../format/storyNodes'

/**
 * The letters a kind's cards are offered with: those of the first cards the row letters. A row holding more of a kind
 * letters them on, and an author writes the counter of any of them the same way, `HP of Rat D`.
 */
const OFFERED_LETTERS = ['A', 'B', 'C']

/** The decisions picked on the foes' cards, `[choice: Aim on foes]`, in the documents' order. */
function decisionsPickedOnFoes(documents: readonly ChapterDocument[]): string[] {
    const ids = documents.flatMap(document => flattenStoredNodes(document.nodes))
        .flatMap(node => node.type === 'choice' && node.onCards === 'foes' ? [node.decisionId] : [])

    return [...new Set(ids)]
}

/**
 * The names of the foe cards' counters an author may write, `[stats: Rat has HP 12]` giving `HP of Rat`, `HP of Rat A`
 * and the next letters, and `HP of {Aim}` for each decision picked on the foes' cards.
 */
export function foeCounterNames(project: ProjectDocument, documents: readonly ChapterDocument[]): string[] {
    const statsOfCharacters = (project.foeStats ?? []).flatMap(stats => {
        const character = project.characters.find(candidate => candidate.id === stats.characterId)

        return character === undefined ? [] : [{ character: character.name, stats: stats.stats.map(stat => stat.name) }]
    })
    const cardNames = statsOfCharacters.flatMap(({ character, stats }) =>
        stats.flatMap(stat => [character, ...OFFERED_LETTERS.map(letter => `${character} ${letter}`)].map(card => `${stat} of ${card}`)))
    const allStats = statsOfCharacters.flatMap(({ stats }) => stats)
    // A stat several kinds share is offered once, as its first kind writes it.
    const statNames = allStats.filter((stat, statIndex) => allStats.findIndex(other => normalizeName(other) === normalizeName(stat)) === statIndex)
    const decisions = decisionsPickedOnFoes(documents).flatMap(id => project.decisions.find(decision => decision.id === id)?.name ?? [])

    return [...cardNames, ...decisions.flatMap(decision => statNames.map(stat => `${stat} of {${decision}}`))]
}
