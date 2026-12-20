import { letteredName } from '../format/cardNames'
import { MAXIMUM_PLACE_NAME_LENGTH } from '../format/placeNames'
import { normalizeName } from '../format/names'
import { valueNamedIn } from '../format/valueTags'
import type { Directive, ImportProblem } from './importTypes'
import { closestStageKeyword, interpretStageDirective } from './stageDirectives'
import { aimedCharacterOf, type StageInstruction, type StageVocabulary } from './stageInstruction'

/**
 * What is wrong with the stage directives of an import, in reading order: those that cannot be read, a character tag
 * that looks like a misspelt directive, a place's name too long for the text box's heading, and an effect, a frame or
 * an overlay aimed at a character the story never brings on stage, changes the picture of, nor brings into the party or
 * the foes (`Rat A` names Rat's card lettered A).
 */
export function stageDirectiveProblems(directives: readonly { directive: Directive; line: number }[], vocabulary: StageVocabulary): ImportProblem[] {
    const instructions = directives.map(({ directive, line }) => ({ directive, line, instruction: interpretStageDirective(directive, vocabulary) }))
    const namedBy = (isNaming: (instruction: StageInstruction) => boolean) => instructions
        .flatMap(({ instruction }) => instruction !== null && isNaming(instruction) ? charactersNamedBy(instruction) : [])
        .map(normalizeName)
    const knownCharacters = new Set([...vocabulary.characterNames.map(normalizeName), ...namedBy(instruction => instruction.type !== 'expression')])
    const shownCharacters = new Set([...knownCharacters, ...namedBy(instruction => instruction.type === 'expression')])

    return instructions.flatMap(({ directive, line, instruction }): ImportProblem[] => {
        if (instruction === null) {
            return [{ severity: 'error', code: 'invalidStageDirective', line, subject: directive.name }]
        }
        const suggestion = instruction.type === 'expression' && !knownCharacters.has(normalizeName(instruction.character))
            ? closestStageKeyword(instruction.character)
            : null
        const aimedAt = aimedCharacterOf(instruction)
        const isShown = (name: string) => shownCharacters.has(normalizeName(name)) || shownCharacters.has(normalizeName(letteredName(name)?.name ?? ''))
        const isAimedAtNewCharacter = aimedAt !== null && valueNamedIn(aimedAt) === null && !isShown(aimedAt)
        const placeName = instruction.type === 'place' ? instruction.name ?? '' : ''

        return [
            ...(suggestion === null ? [] : [{ severity: 'warning', code: 'looksLikeStageKeyword', line, subject: directive.name, suggestion } as const]),
            ...(isAimedAtNewCharacter ? [{ severity: 'warning', code: 'aimedAtNewCharacter', line, subject: aimedAt } as const] : []),
            ...(placeName.length > MAXIMUM_PLACE_NAME_LENGTH ? [{ severity: 'warning', code: 'placeNameTooLong', line, subject: placeName } as const] : []),
        ]
    })
}

/** The characters an entrance, a change of picture, a party or the foes name. */
function charactersNamedBy(instruction: StageInstruction): string[] {
    switch (instruction.type) {
        case 'enter':
        case 'expression':
            return [instruction.character]
        case 'party':
        case 'foes':
            return instruction.members.map(member => member.character)
        case 'addFoe':
            return valueNamedIn(instruction.member.character) === null ? [instruction.member.character] : []
        default:
            return []
    }
}
