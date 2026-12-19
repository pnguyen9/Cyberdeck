import { addPossibleValue, counterTexts, type PossibleValues } from '../format/textValues'
import { required } from '../shared/required'
import { CODE_VALUE_NAMES } from '../format/codes'
import {
    asInTags,
    declarationKind,
    readAssignment,
    readChoiceHeading,
    readCounterDeclaration,
    readDecisionDeclaration,
    readAskCode,
    readRandom,
} from './readControl'

/** `> Yes, I'll go out with you. = Accept`: the value follows the last ` = `. */
export const OPTION_WITH_VALUE = /^(.*\S)\s+=\s*(\S.*)$/

/**
 * What each value may show once the text is read: the project's, and what the text declares, sets
 * or offers anywhere in it, above its first use or below, since pages are cut as lines are read.
 */
export function valuesDeclaredIn(input: string, known: PossibleValues = new Map()): Map<string, string[]> {
    const possible = new Map([...known].map(([name, texts]) => [name, [...texts]]))
    let choiceName: string | null = null

    for (const line of input.split(/\r\n?|\n/)) {
        const trimmed = line.trim()
        const option = trimmed.startsWith('>') ? OPTION_WITH_VALUE.exec(trimmed.slice(1).replace(/\[[^\]]*\]/g, '').trim()) : null

        if (option !== null && choiceName !== null) {
            addPossibleValue(possible, choiceName, asInTags(required(option[2])))
        }

        for (const tag of trimmed.matchAll(/\[\s*([a-z ]+?)\s*:([^\]]*)\]/gi)) {
            const name = required(tag[1]).toLowerCase().replace(/\s+/g, ' ')
            const text = required(tag[2]).trim()

            if (name === 'choice') {
                choiceName = readChoiceHeading(text).decision
                continue
            }
            const values = valuesOfTag(name, text)

            if (values !== null) {
                values.shown.forEach(shown => {
                    addPossibleValue(possible, values.name, shown)
                })
            }
        }
    }
    return possible
}

/** The decision or counter a declaration, a `[set]` or an `[ask code]` names, with what it may then show. Null for any other tag. */
function valuesOfTag(name: string, text: string): { name: string; shown: string[] } | null {
    const declared = declarationKind(name)

    if (declared?.kind === 'decision') {
        const declaration = readDecisionDeclaration(text)

        return declaration === null
            ? null
            : {
                name: declaration.name,
                shown: [
                    ...(declared.multiple ? [declaration.values.join(', ')] : declaration.values),
                    ...Object.values(declaration.shownAs),
                ],
            }
    }

    if (declared?.kind === 'counter') {
        const declaration = readCounterDeclaration(text)

        return declaration === null ? null : { name: declaration.name, shown: counterTexts(String(declaration.initial), declaration.decimals) }
    }

    if (name === 'ask code') {
        const asked = readAskCode(text)

        return asked === null ? null : { name: asked.decision, shown: [...CODE_VALUE_NAMES] }
    }
    const assignment = name === 'set' ? readAssignment(text) : null
    const draw = assignment === null ? null : readRandom(assignment.value)

    return assignment === null
        ? null
        : { name: assignment.name, shown: draw === null ? [assignment.value] : [String(draw.minimum), String(draw.maximum)] }
}
