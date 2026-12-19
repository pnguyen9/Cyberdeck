import { FOE_LETTERS } from '../format/storyFormat'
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

/** The words after a party's last member that put its row along the top edge of the stage. */
const AT_THE_TOP = ['at', 'the', 'top']

/**
 * The party's members, each the words of one, without `at the top` after the last, and whether those words were
 * there: `Bryn, Ash, Wren at the top`, or with a comma before them, `Bryn, Ash, Wren, at the top`.
 */
function withoutAtTheTop(parts: readonly string[][]): { parts: string[][]; atTop: boolean } {
    const last = parts.at(-1) ?? []
    const rest = last.slice(0, -AT_THE_TOP.length)
    const endsAtTheTop = last.length >= AT_THE_TOP.length
        && last.slice(-AT_THE_TOP.length).every((word, index) => word.toLowerCase() === AT_THE_TOP[index])
    const members = rest.length === 0 ? parts.slice(0, -1) : [...parts.slice(0, -1), rest]

    return endsAtTheTop && members.length > 0 ? { parts: members, atTop: true } : { parts: [...parts], atTop: false }
}

/** `[party: Bryn, Ash hurt, Wren]`, `[party: Bryn, Ash, Wren at the top]`, `[party: none]`. */
const readParty: StageHandler = ({ directive, text }, vocabulary) => {
    const written = (directive.written ?? text).split(',').map(part => part.trim().split(/\s+/).filter(word => word !== ''))

    if (written.length === 1 && isNone(written[0] ?? [])) {
        return { type: 'party', members: [], atTop: false }
    }
    const { parts, atTop } = withoutAtTheTop(written)
    const members = parts.map(words => readPicture(words, vocabulary))

    return members.some(member => member === null) ? null : { type: 'party', members: members.filter(member => member !== null), atTop }
}

/** The words that take foes' cards out of the row: `[foes: remove Rat A, Bat]`. */
const REMOVE = /^remove(?:\s+(.*))?$/i

/** `[foes: Rat, Rat, Bat]`, `[foes: none]`, `[foes: remove Rat A, Bat]`. At most 26 cards of one character, lettered A to Z. */
const readFoes: StageHandler = ({ directive, text }, vocabulary) => {
    const written = (directive.written ?? text).trim()
    const removing = REMOVE.exec(written)
    const parts = written.split(',').map(part => part.trim().split(/\s+/).filter(word => word !== ''))

    if (removing !== null) {
        const foes = (removing[1] ?? '').split(',').map(name => name.trim().replace(/\s+/g, ' '))

        return foes.includes('') ? null : { type: 'removeFoes', foes }
    }

    if (parts.length === 1 && isNone(parts[0] ?? [])) {
        return { type: 'foes', members: [] }
    }
    const members = parts.map(words => readPicture(words, vocabulary))
    const counts = new Map<string, number>()

    members.forEach(member => {
        const name = member?.character.toLowerCase() ?? ''

        counts.set(name, (counts.get(name) ?? 0) + 1)
    })
    return members.some(member => member === null) || [...counts.values()].some(count => count > FOE_LETTERS.length)
        ? null
        : { type: 'foes', members: members.filter(member => member !== null) }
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

/** What stands on a character or beside the stage's characters: the party's and the foes' cards, frames and overlays. */
export const ON_CHARACTER_HANDLERS: Readonly<Record<string, StageHandler>> = {
    party: readParty,
    frame: readFrame,
    overlay: readOverlay,
    foes: readFoes,
}
