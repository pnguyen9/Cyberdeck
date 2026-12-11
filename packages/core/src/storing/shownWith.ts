import { normalizeName } from '../format/names'
import { ENDINGS_REACHED, withShown, type Counter, type Decision, type ShownToPlayers, type ShownWhen } from '../format/storyFormat'
import type { ShownDeclaration } from '../importer/importTypes'

/**
 * What players may see, updated with what an import says: each name the import names again moves to
 * the list the import gives it. Names that are neither a decision nor a counter are left out, since
 * `checkReferences` has already reported them. `[shown while not zero]` changes nothing for a
 * decision, which is only shown while it holds something anyway. It changes nothing for the endings
 * reached either, since there are none until one is reached: they are shown always, or once an
 * ending is reached.
 */
export function shownWith(
    shown: ShownToPlayers,
    declarations: readonly ShownDeclaration[],
    decisions: readonly Decision[],
    counters: readonly Counter[],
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

                result = withShown(result, id, when)
            }
        }
    }
    return result
}
