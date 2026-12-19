import { normalizeName } from '../format/names'
import type { Character } from '../format/storyFormat'
import type { ImportResult } from '../importer/importTypes'

/**
 * Characters with the names players read for them in a language, as the text's `[character: Moth as Teigne]` says:
 * each character named there takes those words for that language, the other languages' staying. Characters the text
 * does not name keep theirs, since a chapter's text need not name every character again.
 */
export function withCharacterWords(
    characters: readonly Character[],
    declarations: NonNullable<ImportResult['characterNames']>,
    language: string,
): Character[] {
    const written = new Map(declarations.map(declaration => [normalizeName(declaration.name), declaration.shownAs]))

    return characters.map(character => {
        const words = written.get(normalizeName(character.name))

        return words === undefined ? character : { ...character, named: { ...character.named, [language]: words } }
    })
}
