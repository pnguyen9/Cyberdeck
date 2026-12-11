import { valueWritten } from '../format/valueTags'
import type { AnimationSpec, Placement, ProjectDocument, StageCommand } from '../format/storyFormat'
import { pictureTurnWords } from '../importer/pictureTurn'
import { effectText, lockText } from '../storyboard/stageCommandText'

type CommandOf<Type extends StageCommand['type']> = Extract<StageCommand, { type: Type }>

type DirectiveText<Type extends StageCommand['type']> = (command: CommandOf<Type>, project: ProjectDocument) => string

export function characterName(project: ProjectDocument, characterId: string): string {
    return project.characters.find(character => character.id === characterId)?.name ?? '?'
}

function expressionName(project: ProjectDocument, characterId: string, expressionId: string): string {
    const character = project.characters.find(candidate => candidate.id === characterId)

    return character?.expressions.find(expression => expression.id === expressionId)?.name ?? '?'
}

function placementText(placement: Placement, project: ProjectDocument): string {
    switch (placement.type) {
        case 'auto':
            return ''
        case 'preset':
            return project.positions.find(position => position.id === placement.presetId)?.name ?? '?'
        case 'exact':
            return `${String(placement.x)}%`
    }
}

function animationWords(animation: AnimationSpec): string {
    return words(
        animation.kind ?? '',
        animation.durationMs === null ? '' : `${String(animation.durationMs / 1000)}s`,
        animation.wait ? 'wait' : '',
    )
}

function words(...parts: string[]): string {
    return parts.filter(part => part !== '').join(' ')
}

const effectDirective = (command: Parameters<typeof effectText>[0]) => `[${effectText(command)}]`

const lockDirective = (command: Parameters<typeof lockText>[0]) => `[${lockText(command)}]`

const soundDirective = (command: CommandOf<'sound' | 'voice'>, project: ProjectDocument) =>
    `[${command.type}: ${project.sounds.find(sound => sound.id === command.soundId)?.name ?? '?'}]`

const enterDirective: DirectiveText<'enter'> = (command, project) => {
    const expression = valueWritten(command, project) ?? expressionName(project, command.characterId, command.expressionId)

    return `[enter: ${words(
        characterName(project, command.characterId),
        placementText(command.placement, project),
        command.facing === null ? '' : `facing-${command.facing}`,
        // `middle` alone is the centre. Without a position, a character enters at the middle depth
        // anyway, so it is left out.
        command.depth === null || (command.depth === 'middle' && command.placement.type === 'auto') ? '' : command.depth,
        expression === 'normal' ? '' : expression,
        animationWords(command.animation),
    )}]`
}

const moveDirective: DirectiveText<'move'> = (command, project) => `[move: ${words(
    characterName(project, command.characterId),
    command.placement === null ? '' : placementText(command.placement, project),
    command.depth ?? '',
    animationWords(command.animation),
)}]`

const expressionDirective: DirectiveText<'expression'> = (command, project) => {
    const expression = valueWritten(command, project) ?? expressionName(project, command.characterId, command.expressionId)

    return `[${characterName(project, command.characterId)}: ${words(expression, pictureTurnWords(command.turn))}]`
}

const backgroundDirective: DirectiveText<'background'> = (command, project) => {
    const background = project.backgrounds.find(candidate => candidate.id === command.backgroundId)

    return `[bg: ${valueWritten(command, project) ?? background?.name ?? '?'}]`
}

const illustrationDirective: DirectiveText<'illustration'> = (command, project) => {
    const illustration = project.illustrations.find(candidate => candidate.id === command.illustrationId)
    const named = command.illustrationId === null ? 'none' : (illustration?.name ?? '?')

    return `[illustration: ${valueWritten(command, project) ?? named}]`
}

const musicDirective: DirectiveText<'music'> = (command, project) =>
    `[music: ${command.musicId === null ? 'stop' : project.music.find(track => track.id === command.musicId)?.name ?? '?'}]`

/** How each stage command is written as a directive, by its type. */
const DIRECTIVE_TEXTS: { [Type in StageCommand['type']]: DirectiveText<Type> } = {
    background: backgroundDirective,
    transition: effectDirective,
    shake: effectDirective,
    flash: effectDirective,
    fade: effectDirective,
    tint: effectDirective,
    continued: command => `[to be continued: ${command.text ?? 'none'}]`,
    gameMode: lockDirective,
    noGoingBack: lockDirective,
    textMode: command => `[text: ${command.mode}]`,
    clear: () => '[clear]',
    illustration: illustrationDirective,
    music: musicDirective,
    sound: soundDirective,
    voice: soundDirective,
    video: (command, project) => `[video: ${project.videos.find(video => video.id === command.videoId)?.name ?? '?'}]`,
    enter: enterDirective,
    exit: (command, project) => `[exit: ${words(characterName(project, command.characterId), animationWords(command.animation))}]`,
    move: moveDirective,
    expression: expressionDirective,
    wait: command => `[wait: ${String(command.seconds)}]`,
}

/** A stage command as the directive that imports back into it. */
export function directiveText(command: StageCommand, project: ProjectDocument): string {
    const write = DIRECTIVE_TEXTS[command.type] as DirectiveText<StageCommand['type']>

    return write(command, project)
}
