import { normalizeName } from '../format/names'
import { ENDINGS_REACHED, withShown, type Counter, type Decision, type ShownToPlayers, type ShownWhen } from '../format/storyFormat'
import type { ShownDeclaration } from '../importer/importTypes'
import { withWordsIn } from '../format/wordsByLanguage'
import { omit, withoutEntry } from '../shared/omit'

/**
 * What players may see, updated with what an import says: each name the import names again moves to
 * the list the import gives it. Names that are neither a decision nor a counter are left out, since
 * `checkReferences` has already reported them. `[shown while not zero]` changes nothing for a
 * decision, which is only shown while it holds something anyway. It changes nothing for the endings
 * reached either, since there are none until one is reached: they are shown always, or once an
 * ending is reached. The words players read for a name, `[shown: Trust as Confiance]`, are kept by `language`, the
 * text's: a name listed without words loses that language's.
 */
export function shownWith(
    shown: ShownToPlayers,
    declarations: readonly ShownDeclaration[],
    decisions: readonly Decision[],
    counters: readonly Counter[],
    language: string,
): ShownToPlayers {
    const idsByName = new Map([...decisions, ...counters].map(entry => [normalizeName(entry.name), entry.id]))
    const counterIds = new Set(counters.map(counter => counter.id))
    let result = shown

    for (const declaration of declarations) {
        for (const name of declaration.names) {
            const id = idsByName.get(normalizeName(name))

            if (normalizeName(name) === ENDINGS_REACHED) {
                result = { ...result, endings: declaration.when === 'whileNotZero' ? 'afterAnEnding' : declaration.when }
            } else if (id !== undefined) {
                const when: ShownWhen = declaration.when === 'whileNotZero' && !counterIds.has(id) ? 'always' : declaration.when

                result = withShownWords(withShown(result, id, when), id, withWordsIn(result.names?.[id], language, declaration.shownAs?.[name]))
            }
        }
    }
    return result
}

/** What players may see, with the words they read for a decision or a counter, by language: its name alone when there are none. */
function withShownWords(shown: ShownToPlayers, id: string, words: Record<string, string> | undefined): ShownToPlayers {
    const others = withoutEntry(shown.names ?? {}, id)
    const names = words === undefined ? others : { ...others, [id]: words }

    return Object.keys(names).length === 0 ? omit(shown, 'names') : { ...shown, names }
}
