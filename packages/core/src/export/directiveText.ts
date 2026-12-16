import { valueWritten } from '../format/valueTags'
import type { ProjectDocument, StageCommand } from '../format/storyFormat'
import {
    animationWords,
    characterName,
    describeStageCommand,
    expressionName,
    joined,
    placementWords,
    type CommandOf,
} from '../storyboard/stageCommandText'

/**
 * An entrance as its tag is written, brackets aside, so that it imports back into the same command:
 * the picture named `normal` and a depth that changes nothing are left out.
 */
function enterWords(command: CommandOf<'enter'>, project: ProjectDocument): string {
    const expression = valueWritten(command, project) ?? expressionName(command.characterId, command.expressionId, project)

    return `enter: ${joined(
        characterName(command.characterId, project),
        placementWords(command.placement, project),
        command.facing === null ? '' : `facing-${command.facing}`,
        // `middle` alone is the centre. Without a position, a character enters at the middle depth
        // anyway, so it is left out.
        command.depth === null || (command.depth === 'middle' && command.placement.type === 'auto') ? '' : command.depth,
        expression === 'normal' ? '' : expression,
        animationWords(command.animation),
    )}`
}

/** A stage command as the directive that imports back into it. */
export function directiveText(command: StageCommand, project: ProjectDocument): string {
    return `[${command.type === 'enter' ? enterWords(command, project) : describeStageCommand(command, project)}]`
}
