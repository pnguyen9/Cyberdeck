import type { AnimationKind, Depth, Facing } from '../format/storyFormat'
import { normalizeName } from '../format/names'
import { isOneOf } from '../shared/isOneOf'
import type { AnimationWords, PositionWord, StageVocabulary } from './stageInstruction'

/**
 * The words of an effect: at most one of `names`, at most one duration (`0.4s`, `500ms`, or a
 * number of seconds). Null when a word is anything else.
 */
export function readEffectWords<Name extends string>(
    words: readonly string[],
    names: readonly Name[],
): { name: Name | null; durationMs: number | null } | null {
    const read = { name: null as Name | null, durationMs: null as number | null }

    for (const word of words.map(candidate => candidate.toLowerCase())) {
        const duration = /^(\d+(?:\.\d+)?)(s|ms)?$/.exec(word)

        if (duration !== null && read.durationMs === null) {
            read.durationMs = Number(duration[1]) * (duration[2] === 'ms' ? 1 : 1000)
        } else if (isOneOf(names, word) && read.name === null) {
            read.name = word
        } else {
            return null
        }
    }
    return read
}

/** Other spellings of the default presets. */
const POSITION_ALIASES: Readonly<Record<string, string>> = { centre: 'center', middle: 'center' }

export type CharacterDirective = 'enter' | 'exit' | 'move'

export const ANIMATIONS_BY_DIRECTIVE: Readonly<Record<CharacterDirective, readonly AnimationKind[]>> = {
    enter: ['instant', 'fade', 'slide-from-left', 'slide-from-right'],
    exit: ['instant', 'fade', 'slide-to-left', 'slide-to-right'],
    move: ['instant'],
}
const ALL_ANIMATIONS = new Set<string>([...ANIMATIONS_BY_DIRECTIVE.enter, ...ANIMATIONS_BY_DIRECTIVE.exit])

/**
 * A word after the character name, sorted into what it sets. `other` words are expressions or
 * mistakes.
 */
type ArgumentWord =
    | { type: 'position'; position: PositionWord }
    | { type: 'facing'; facing: Facing }
    | { type: 'depth'; depth: Depth }
    | { type: 'animation'; kind: AnimationKind }
    | { type: 'duration'; durationMs: number }
    | { type: 'wait' }
    | { type: 'invalid' }
    | { type: 'other'; word: string }

function classifyWord(word: string, vocabulary: StageVocabulary): ArgumentWord {
    const lowerCaseWord = word.toLowerCase()
    const presetName = POSITION_ALIASES[lowerCaseWord] ?? lowerCaseWord
    const preset = vocabulary.positionNames.find(name => normalizeName(name) === presetName)

    if (preset !== undefined) {
        return { type: 'position', position: { type: 'preset', name: preset } }
    }
    const percentage = /^(\d+(?:\.\d+)?)%$/.exec(lowerCaseWord)

    if (percentage !== null) {
        const percent = Number(percentage[1])

        return percent <= 100 ? { type: 'position', position: { type: 'exact', x: percent } } : { type: 'invalid' }
    }

    if (lowerCaseWord === 'near' || lowerCaseWord === 'middle' || lowerCaseWord === 'far') {
        return { type: 'depth', depth: lowerCaseWord }
    }

    if (lowerCaseWord === 'facing-left' || lowerCaseWord === 'facing-right') {
        return { type: 'facing', facing: lowerCaseWord === 'facing-left' ? 'left' : 'right' }
    }

    if (ALL_ANIMATIONS.has(lowerCaseWord)) {
        return { type: 'animation', kind: lowerCaseWord as AnimationKind }
    }
    const duration = /^(\d+(?:\.\d+)?)(s|ms)$/.exec(lowerCaseWord)

    if (duration !== null) {
        return { type: 'duration', durationMs: Number(duration[1]) * (duration[2] === 's' ? 1000 : 1) }
    }
    return lowerCaseWord === 'wait' ? { type: 'wait' } : { type: 'other', word }
}

/** The words after the character name, as `readArgumentWords` sorts them. */
export interface ArgumentWords {
    position: PositionWord | null
    facing: Facing | null
    depth: Depth | null
    expression: string | null
    animation: AnimationWords
}

/**
 * Sorts the words after the character name. Null when a word is out of place: a second
 * position, an animation this directive cannot play, or an unknown word where none is allowed.
 */
export function readArgumentWords(words: readonly string[], directive: CharacterDirective, vocabulary: StageVocabulary): ArgumentWords | null {
    const read: ArgumentWords = {
        position: null,
        facing: null,
        depth: null,
        expression: null,
        animation: { kind: null, durationMs: null, wait: false },
    }
    // `middle` is both an old name for the centre and a depth: beside another position, it is the depth.
    const classifiedWords = words.map(word => ({ isMiddle: word.toLowerCase() === 'middle', classified: classifyWord(word, vocabulary) }))
    const hasOtherPosition = classifiedWords.some(({ isMiddle, classified }) => !isMiddle && classified.type === 'position')

    for (const { isMiddle, classified: asAlone } of classifiedWords) {
        const classified: ArgumentWord = hasOtherPosition && isMiddle ? { type: 'depth', depth: 'middle' } : asAlone

        switch (classified.type) {
            case 'position':
                if (read.position !== null || directive === 'exit') {
                    return null
                }
                read.position = classified.position
                break
            case 'facing':
                if (read.facing !== null || directive !== 'enter') {
                    return null
                }
                read.facing = classified.facing
                break
            case 'depth':
                if (read.depth !== null || directive === 'exit') {
                    return null
                }
                read.depth = classified.depth
                break
            case 'animation':
                if (read.animation.kind !== null || !ANIMATIONS_BY_DIRECTIVE[directive].includes(classified.kind)) {
                    return null
                }
                read.animation.kind = classified.kind
                break
            case 'duration':
                if (read.animation.durationMs !== null) {
                    return null
                }
                read.animation.durationMs = classified.durationMs
                break
            case 'wait':
                read.animation.wait = true
                break
            case 'invalid':
                return null
            case 'other':
                if (read.expression !== null || directive !== 'enter') {
                    return null
                }
                read.expression = classified.word
                break
        }
    }
    return read
}

/**
 * The number of leading words naming the character entering: a known character's name, else the
 * first word, since the words after it may be an expression. None when the first word is a keyword.
 */
export function leadingCharacterWordCount(words: readonly string[], vocabulary: StageVocabulary): number {
    const knownNames = new Set(vocabulary.characterNames.map(normalizeName))

    for (let wordCount = words.length; wordCount > 1; wordCount--) {
        if (knownNames.has(normalizeName(words.slice(0, wordCount).join(' ')))) {
            return wordCount
        }
    }
    const firstWord = words[0]

    return firstWord === undefined || classifyWord(firstWord, vocabulary).type !== 'other' ? 0 : 1
}

/** For `exit` and `move`, which take no expression: the name is every word before the first keyword. */
export function wordsBeforeFirstKeyword(words: readonly string[], vocabulary: StageVocabulary): number {
    const firstKeywordIndex = words.findIndex(word => classifyWord(word, vocabulary).type !== 'other')

    return firstKeywordIndex === -1 ? words.length : firstKeywordIndex
}
