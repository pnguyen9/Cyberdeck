import type { PictureWords, StageHandler, StageVocabulary } from './stageInstruction'
import { leadingCharacterWordCount, readEffectWords } from './stageWords'

/** The word that takes a party, a frame or an overlay away. `off` reads the same. */
const NONE_WORDS = new Set(['none', 'off'])

const isNone = (words: readonly string[]) => words.length === 1 && NONE_WORDS.has((words[0] ?? '').toLowerCase())

/** `Ash hurt`: a character, known names read whole, then the expression its other words name. Null for no words. */
function readPicture(words: readonly string[], vocabulary: StageVocabulary): PictureWords | null {
    const characterWordCount = Math.max(leadingCharacterWordCount(words, vocabulary), Math.min(words.length, 1))
    const expression = words.slice(characterWordCount).join(' ')

    return characterWordCount === 0 ? null : { character: words.slice(0, characterWordCount).join(' '), expression: expression === '' ? null : expression }
}

/**
 * An effect's words, then the character it is aimed at, if any: `strong on Bryn`, `red Bryn`, `Bryn`.
 * Without `on`, the character is every word after those of the effect. Null when the effect's words are
 * not understood or `on` names no one.
 */
export function readAimedEffectWords<Name extends string>(
    words: readonly string[],
    names: readonly Name[],
): { name: Name | null; durationMs: number | null; character: string | null } | null {
    const onIndex = words.findIndex(word => word.toLowerCase() === 'on')
    let effectWordCount = onIndex

    if (onIndex === -1) {
        effectWordCount = 0

        while (effectWordCount < words.length && readEffectWords(words.slice(0, effectWordCount + 1), names) !== null) {
            effectWordCount++
        }
    }
    const effect = readEffectWords(words.slice(0, effectWordCount), names)
    const character = words.slice(onIndex === -1 ? effectWordCount : onIndex + 1).join(' ')

    if (effect === null || (onIndex !== -1 && character === '')) {
        return null
    }
    return { ...effect, character: character === '' ? null : character }
}

/** `[party: Bryn, Ash hurt, Wren]`, `[party: none]`. */
const readParty: StageHandler = ({ directive, text }, vocabulary) => {
    const parts = (directive.written ?? text).split(',').map(part => part.trim().split(/\s+/).filter(word => word !== ''))

    if (parts.length === 1 && isNone(parts[0] ?? [])) {
        return { type: 'party', members: [] }
    }
    const members = parts.map(words => readPicture(words, vocabulary))

    return members.some(member => member === null) ? null : { type: 'party', members: members.filter(member => member !== null) }
}

/**
 * The words of a frame or an overlay, `Sparkles on Wisp`, `Haze behind Wisp`, `none on Wisp`: the picture,
 * where it goes, and the character. Null without a picture or a character.
 */
function readLayered(words: readonly string[], places: readonly string[], vocabulary: StageVocabulary) {
    const placeIndex = words.findLastIndex(word => places.includes(word.toLowerCase()))
    const pictureWords = words.slice(0, Math.max(placeIndex, 0))
    const character = words.slice(placeIndex + 1).join(' ')
    const picture = isNone(pictureWords) ? null : readPicture(pictureWords, vocabulary)

    if (placeIndex <= 0 || character === '' || (picture === null && !isNone(pictureWords))) {
        return null
    }
    return { character, picture, behind: (words[placeIndex] ?? '').toLowerCase() === 'behind' }
}

/** `[frame: Gilded on Wisp]`, `[frame: none on Wisp]`. */
const readFrame: StageHandler = ({ directive }, vocabulary) => {
    const read = readLayered(directive.arguments, ['on'], vocabulary)

    return read === null ? null : { type: 'frame', character: read.character, picture: read.picture }
}

/** `[overlay: Sparkles on Wisp]`, `[overlay: Haze behind Wisp]`, `[overlay: none on Wisp]`. */
const readOverlay: StageHandler = ({ directive }, vocabulary) => {
    const read = readLayered(directive.arguments, ['on', 'behind'], vocabulary)

    return read === null ? null : { type: 'overlay', ...read }
}

/** What stands on a character or beside the stage's characters: the party's cards, frames and overlays. */
export const ON_CHARACTER_HANDLERS: Readonly<Record<string, StageHandler>> = {
    party: readParty,
    frame: readFrame,
    overlay: readOverlay,
}
