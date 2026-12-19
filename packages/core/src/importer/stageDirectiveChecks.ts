import { normalizeName } from '../format/names'
import type { Directive, ImportProblem } from './importTypes'
import { closestStageKeyword, interpretStageDirective } from './stageDirectives'
import { aimedCharacterOf, type StageInstruction, type StageVocabulary } from './stageInstruction'

/**
 * What is wrong with the stage directives of an import, in reading order: those that cannot be read, a character tag
 * that looks like a misspelt directive, and an effect, a frame or an overlay aimed at a character the story never
 * brings on stage, changes the picture of, nor brings into the party.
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
        const isAimedAtNewCharacter = aimedAt !== null && !shownCharacters.has(normalizeName(aimedAt))

        return [
            ...(suggestion === null ? [] : [{ severity: 'warning', code: 'looksLikeStageKeyword', line, subject: directive.name, suggestion } as const]),
            ...(isAimedAtNewCharacter ? [{ severity: 'warning', code: 'aimedAtNewCharacter', line, subject: aimedAt } as const] : []),
        ]
    })
}

/** The characters an entrance, a change of picture or a party names. */
function charactersNamedBy(instruction: StageInstruction): string[] {
    switch (instruction.type) {
        case 'enter':
        case 'expression':
            return [instruction.character]
        case 'party':
            return instruction.members.map(member => member.character)
        default:
            return []
    }
}
