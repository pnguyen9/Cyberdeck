import { normalizeName } from '../format/names'
import type { Directive, ImportProblem } from './importTypes'
import { closestStageKeyword, interpretStageDirective } from './stageDirectives'
import { aimedCharacterOf, type StageVocabulary } from './stageInstruction'

/**
 * What is wrong with the stage directives of an import, in reading order: those that cannot be read, a character tag
 * that looks like a misspelt directive, and an effect, a frame or an overlay aimed at a character the story never
 * brings on stage nor into the party.
 */
export function stageDirectiveProblems(directives: readonly { directive: Directive; line: number }[], vocabulary: StageVocabulary): ImportProblem[] {
    const instructions = directives.map(({ directive, line }) => ({ directive, line, instruction: interpretStageDirective(directive, vocabulary) }))
    const enteringCharacters = instructions.flatMap(({ instruction }) => instruction?.type === 'enter' ? [instruction.character]
        : instruction?.type === 'party' ? instruction.members.map(member => member.character) : [])
    const knownCharacters = new Set([...vocabulary.characterNames, ...enteringCharacters].map(normalizeName))

    return instructions.flatMap(({ directive, line, instruction }): ImportProblem[] => {
        if (instruction === null) {
            return [{ severity: 'error', code: 'invalidStageDirective', line, subject: directive.name }]
        }
        const suggestion = instruction.type === 'expression' && !knownCharacters.has(normalizeName(instruction.character))
            ? closestStageKeyword(instruction.character)
            : null
        const aimedAt = aimedCharacterOf(instruction)
        const isAimedAtNewCharacter = aimedAt !== null && !knownCharacters.has(normalizeName(aimedAt))

        return [
            ...(suggestion === null ? [] : [{ severity: 'warning', code: 'looksLikeStageKeyword', line, subject: directive.name, suggestion } as const]),
            ...(isAimedAtNewCharacter ? [{ severity: 'warning', code: 'aimedAtNewCharacter', line, subject: aimedAt } as const] : []),
        ]
    })
}
