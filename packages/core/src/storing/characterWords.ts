import type { Gender } from '../format/grammaticalGender'
import { normalizeName } from '../format/names'
import type { Character } from '../format/storyFormat'
import type { ImportResult } from '../importer/importTypes'
import { withWordsIn } from '../format/wordsByLanguage'
import { omit } from '../shared/omit'

/**
 * Characters with the names players read for them in a language and their grammatical gender there, as the text's
 * `[character: Moth as Teigne (feminine)]` says: each character named there takes those words for that language, the
 * other languages' staying, and that gender there, or loses that language's gender when the declaration gives none.
 * Characters the text does not name keep theirs, since a chapter's text need not name every character again, and a
 * declaration giving only a gender, `[character: Bryn (feminine)]`, keeps the words.
 */
export function withCharacterWords(
    characters: readonly Character[],
    declarations: NonNullable<ImportResult['characterNames']>,
    language: string,
): Character[] {
    const words = new Map<string, string>()
    const genders = new Map<string, Gender | undefined>()

    for (const declaration of declarations) {
        const key = normalizeName(declaration.name)

        if (declaration.shownAs !== undefined) {
            words.set(key, declaration.shownAs)
        }
        genders.set(key, declaration.gender)
    }

    return characters.map(character => {
        const key = normalizeName(character.name)
        const named = words.get(key)
        const worded = named === undefined ? character : { ...character, named: { ...character.named, [language]: named } }

        if (!genders.has(key)) {
            return worded
        }
        const gender = withWordsIn(character.gender, language, genders.get(key))

        return gender === undefined ? omit(worded, 'gender') : { ...worded, gender }
    })
}
