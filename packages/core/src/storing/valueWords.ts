import { normalizeName } from '../format/names'
import type { Decision } from '../format/storyFormat'
import { withWordsIn } from '../format/wordsByLanguage'
import type { DecisionDeclaration } from '../importer/importTypes'
import { omit } from '../shared/omit'

/**
 * Decisions with the words players read for their values in a language and their grammatical gender there, as each
 * declaration of the text says (`[decision: Foe = Rat as le rat (masculine)]`): a value declared without words, or
 * without a gender, loses that language's, the other languages' staying. Decisions the text does not declare are left as they are.
 */
export function withValueWords(decisions: readonly Decision[], declarations: readonly DecisionDeclaration[], language: string): Decision[] {
    const declared = new Map(declarations.map(declaration => [normalizeName(declaration.name), declaration]))

    return decisions.map(decision => {
        const declaration = declared.get(normalizeName(decision.name))

        if (declaration === undefined) {
            return decision
        }
        const written = new Map(Object.entries(declaration.shownAs ?? {}).map(([name, words]) => [normalizeName(name), words]))
        const marked = new Map(Object.entries(declaration.gender ?? {}).map(([name, gender]) => [normalizeName(name), gender]))

        return {
            ...decision,
            values: decision.values.map(value => {
                const shownAs = withWordsIn(value.shownAs, language, written.get(normalizeName(value.name)))
                const gender = withWordsIn(value.gender, language, marked.get(normalizeName(value.name)))

                const worded = shownAs === undefined ? omit(value, 'shownAs') : { ...value, shownAs }

                return gender === undefined ? omit(worded, 'gender') : { ...worded, gender }
            }),
        }
    })
}
