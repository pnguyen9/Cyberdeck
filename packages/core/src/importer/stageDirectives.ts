import { TAG_KEYWORDS } from '../format/tags'
import type { Directive } from './importTypes'
import { CONTROL_DIRECTIVE_NAMES } from './readControl'
import { CHARACTER_HANDLERS, readExpressionChange } from './stageCharacters'
import { EFFECT_HANDLERS } from './stageEffects'
import type { StageHandler, StageInstruction, StageVocabulary } from './stageInstruction'
import { MODE_HANDLERS } from './stageModes'
import { ON_CHARACTER_HANDLERS } from './stageOnCharacters'
import { SCENERY_HANDLERS } from './stageScenery'

export const STAGE_KEYWORDS: readonly string[] = [
    'bg',
    'background',
    'transition',
    'music',
    'sound',
    'voice',
    'video',
    'enter',
    'exit',
    'move',
    'wait',
    'shake',
    'flash',
    'fade out',
    'fade in',
    'tint',
    'text',
    'clear',
    'illustration',
    'cg',
    TAG_KEYWORDS.style,
    'to be continued',
    'place',
    'check party',
    'game mode',
    'no going back',
    'party',
    'frame',
    'overlay',
    'foes',
]

/**
 * How each stage directive is read, by its name: one per name of `STAGE_KEYWORDS` but `style`,
 * which the import reads as part of the text.
 */
export const STAGE_HANDLERS: Readonly<Record<string, StageHandler>> = {
    ...SCENERY_HANDLERS,
    ...EFFECT_HANDLERS,
    ...MODE_HANDLERS,
    ...CHARACTER_HANDLERS,
    ...ON_CHARACTER_HANDLERS,
}

/**
 * Reads a stage directive. A name that is not a keyword is a character changing expression:
 * `[marie: surprised]`. Returns null when the directive lacks what it needs.
 *
 * In `enter`, `exit` and `move`, the words after the character name may come in any order: a
 * position, `facing-left` or `facing-right`, an animation, a duration (`1.2s`, `500ms`), `wait`,
 * and for `enter` one expression.
 */
export function interpretStageDirective(directive: Directive, vocabulary: StageVocabulary): StageInstruction | null {
    const handler = Object.hasOwn(STAGE_HANDLERS, directive.name) ? STAGE_HANDLERS[directive.name] : undefined

    return (handler ?? readExpressionChange)({ directive, text: directive.arguments.join(' ') }, vocabulary)
}

/**
 * Keywords a misspelled directive may have been meant as. Those under four letters (`bg`, `if`,
 * `end`, `set`) are too close to ordinary names (`Seth`) to be suggested.
 */
const SUGGESTED_KEYWORDS = [...STAGE_KEYWORDS, ...CONTROL_DIRECTIVE_NAMES]
    .filter(keyword => keyword.length >= 4 && !keyword.includes(' '))

/**
 * The keyword a directive name is probably a misspelling of, or null. Short keywords accept one
 * mistake and longer ones two, so that real names (`Muse`, `Wade`) are not taken for typos.
 */
export function closestStageKeyword(name: string): string | null {
    const normalizedName = name.toLowerCase()

    if (STAGE_KEYWORDS.includes(normalizedName) || CONTROL_DIRECTIVE_NAMES.has(normalizedName)) {
        return null
    }
    let closestKeyword: string | null = null
    let closestDistance = Number.POSITIVE_INFINITY

    for (const keyword of SUGGESTED_KEYWORDS) {
        const distance = editDistance(normalizedName, keyword)
        const tolerance = keyword.length >= 5 ? 2 : 1

        if (distance <= tolerance && distance < closestDistance) {
            closestKeyword = keyword
            closestDistance = distance
        }
    }
    return closestKeyword
}

/**
 * The fewest insertions, deletions, substitutions and swaps of two neighbouring letters turning
 * one text into the other (optimal string alignment): `lopp` is one mistake away from `loop`.
 */
function editDistance(first: string, second: string): number {
    const distances: number[][] = [Array.from({ length: second.length + 1 }, (_, index) => index)]
    const distanceAt = (firstIndex: number, secondIndex: number) => distances[firstIndex]?.[secondIndex] ?? 0

    for (let firstIndex = 1; firstIndex <= first.length; firstIndex++) {
        const row = [firstIndex]

        distances.push(row)

        for (let secondIndex = 1; secondIndex <= second.length; secondIndex++) {
            const substitutionCost = first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1
            let distance = Math.min(
                distanceAt(firstIndex - 1, secondIndex) + 1,
                distanceAt(firstIndex, secondIndex - 1) + 1,
                distanceAt(firstIndex - 1, secondIndex - 1) + substitutionCost,
            )
            const isSwap = firstIndex > 1 && secondIndex > 1
                && first[firstIndex - 1] === second[secondIndex - 2] && first[firstIndex - 2] === second[secondIndex - 1]

            if (isSwap) {
                distance = Math.min(distance, distanceAt(firstIndex - 2, secondIndex - 2) + 1)
            }
            row.push(distance)
        }
    }
    return distanceAt(first.length, second.length)
}
