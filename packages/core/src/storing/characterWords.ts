import type { Gender } from '../format/grammaticalGender'
import { normalizeName } from '../format/names'
import type { Character } from '../format/storyFormat'
import type { ImportResult } from '../importer/importTypes'

/**
 * Characters with the names players read for them in a language and their grammatical gender there, as the text's
 * `[character: Moth as Teigne (feminine)]` says: each character named there takes those words, or that gender, for that
 * language, the other languages' staying. Characters the text does not name keep theirs, since a chapter's text need not
 * name every character again, and a declaration giving only a gender, `[character: Bryn (feminine)]`, keeps the words.
 */
export function withCharacterWords(
    characters: readonly Character[],
    declarations: NonNullable<ImportResult['characterNames']>,
    language: string,
): Character[] {
    const words = new Map<string, string>()
    const genders = new Map<string, Gender>()

    for (const declaration of declarations) {
        const key = normalizeName(declaration.name)

        if (declaration.shownAs !== undefined) {
            words.set(key, declaration.shownAs)
        }

        if (declaration.gender !== undefined) {
            genders.set(key, declaration.gender)
        }
    }

    return characters.map(character => {
        const key = normalizeName(character.name)
        const named = words.get(key)
        const gender = genders.get(key)

        return {
            ...character,
            ...(named === undefined ? {} : { named: { ...character.named, [language]: named } }),
            ...(gender === undefined ? {} : { gender: { ...character.gender, [language]: gender } }),
        }
    })
}
