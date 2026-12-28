import { nameOf } from '../format/names'
import { valueWritten } from '../format/valueTags'
import { pictureTurnWords } from '../format/pictureTurnWords'
import { cardOf, type AnimationSpec, type CardRef, type CharacterPicture, type Placement, type ProjectDocument, type StageCommand } from '../format/storyFormat'
import { cardName } from '../format/cardNames'

/** A lock as its tag is written, brackets aside: `game mode`, `no going back: until an ending`, `game mode: off`. */
function lockText(command: Extract<StageCommand, { type: 'gameMode' | 'noGoingBack' }>): string {
    const name = command.type === 'gameMode' ? 'game mode' : 'no going back'

    if (!command.on) {
        return `${name}: off`
    }
    return command.untilEnding === true ? `${name}: until an ending` : name
}

/** A transition or screen effect as written, defaults left out: `shake: strong 0.4s`, `fade out: white`, `tint: none`. */
function effectText(command: CommandOf<'transition' | 'shake' | 'flash' | 'fade' | 'tint'>): string {
    const seconds = (durationMs: number | null) => durationMs === null ? '' : `${String(durationMs / 1000)}s`
    const written = (name: string, words: string[]) => {
        const argumentText = words.filter(word => word !== '').join(' ')

        return argumentText === '' ? name : `${name}: ${argumentText}`
    }

    switch (command.type) {
        case 'transition':
            return written('transition', [command.name, seconds(command.durationMs)])
        case 'shake':
            return written('shake', [command.strength === 'light' ? '' : command.strength, seconds(command.durationMs)])
        case 'flash':
            return written('flash', [command.color === 'white' ? '' : command.color, seconds(command.durationMs)])
        case 'fade':
            return written(`fade ${command.direction}`, [command.color === 'black' ? '' : command.color, seconds(command.durationMs)])
        case 'tint':
            return written('tint', [command.tint ?? 'none'])
    }
}

/** Where a character stands as written: a position's name, a percentage, or nothing for the automatic place. */
export function placementWords(placement: Placement, project: ProjectDocument): string {
    switch (placement.type) {
        case 'auto':
            return ''
        case 'preset':
            return nameOf(project.positions, placement.presetId)
        case 'exact':
            return `${String(placement.x)}%`
    }
}

/** The words given, empty ones left out, joined by spaces. */
export function joined(...parts: string[]): string {
    return parts.filter(word => word !== '').join(' ')
}

/** An entrance, exit or move's animation as written: its kind, its duration and `wait`, those given. */
export function animationWords(animation: AnimationSpec): string {
    return joined(
        animation.kind ?? '',
        animation.durationMs === null ? '' : `${String(animation.durationMs / 1000)}s`,
        animation.wait ? 'wait' : '',
    )
}

/** A character's name, `?` for one not in the project. */
export function characterName(characterId: string, project: ProjectDocument): string {
    return nameOf(project.characters, characterId)
}

/** The name of one of a character's pictures, `?` for one not in the project. */
export function expressionName(characterId: string, expressionId: string, project: ProjectDocument): string {
    const character = project.characters.find(candidate => candidate.id === characterId)

    return nameOf(character?.expressions, expressionId)
}

export type CommandOf<Type extends StageCommand['type']> = Extract<StageCommand, { type: Type }>

type CommandText<Type extends StageCommand['type']> = (command: CommandOf<Type>, project: ProjectDocument) => string

const backgroundText: CommandText<'background'> = (command, project) => {
    const background = project.backgrounds.find(candidate => candidate.id === command.backgroundId)

    return `bg: ${valueWritten(command, project) ?? background?.name ?? '?'}`
}

const illustrationText: CommandText<'illustration'> = (command, project) => {
    const illustration = project.illustrations.find(candidate => candidate.id === command.illustrationId)
    const named = command.illustrationId === null ? 'none' : (illustration?.name ?? '?')

    return `illustration: ${valueWritten(command, project) ?? named}`
}

const enterText: CommandText<'enter'> = (command, project) => {
    const parts = [
        characterName(command.characterId, project),
        placementWords(command.placement, project),
        command.facing === null ? '' : `facing-${command.facing}`,
        command.depth ?? '',
        valueWritten(command, project) ?? expressionName(command.characterId, command.expressionId, project),
        animationWords(command.animation),
    ]

    return `enter: ${parts.filter(word => word !== '' && word !== 'normal').join(' ')}`
}

const moveText: CommandText<'move'> = (command, project) => `move: ${joined(
    characterName(command.characterId, project),
    command.placement === null ? '' : placementWords(command.placement, project),
    command.depth ?? '',
    animationWords(command.animation),
)}`

const expressionText: CommandText<'expression'> = (command, project) => {
    const expression = valueWritten(command, project) ?? expressionName(command.characterId, command.expressionId, project)

    return `${characterName(command.characterId, project)}: ${joined(expression, pictureTurnWords(command.turn))}`
}

function soundText(command: CommandOf<'sound' | 'voice'>, project: ProjectDocument): string {
    return `${command.type}: ${nameOf(project.sounds, command.soundId)}`
}

/** An effect aimed at one character, `shake: Bryn`, `flash: red on Bryn`; the whole stage's as it is. */
function aimedText(command: CommandOf<'shake' | 'flash'>, project: ProjectDocument): string {
    const text = effectText(command)

    if (command.characterId === undefined) {
        return text
    }
    const name = aimedCardText({ ...command, characterId: command.characterId }, project)

    return text.includes(':') ? `${text} on ${name}` : `${text}: ${name}`
}

/** A picture laid on a character as written: its character, then its expression unless `normal`. */
function pictureWords(picture: CharacterPicture, project: ProjectDocument): string {
    const expression = expressionName(picture.characterId, picture.expressionId, project)

    return joined(characterName(picture.characterId, project), expression === 'normal' ? '' : expression)
}

/** A frame or an overlay as written: `frame: Gilded on Wisp`, `overlay: Haze behind Wisp`, `overlay: none on Wisp`, `overlay: add Haze on Wisp`. */
function layeredText(command: CommandOf<'frame' | 'overlay'>, project: ProjectDocument): string {
    const picture = command.picture === null ? 'none' : pictureWords(command.picture, project)
    const where = command.type === 'overlay' && command.behind === true ? 'behind' : 'on'
    const change = command.type === 'overlay' && command.change !== undefined ? `${command.change} ` : ''

    return `${command.type}: ${change}${picture} ${where} ${aimedCardText(command, project)}`
}

/** The card a command is aimed at as written: `Rat A`, or the value naming it, `{Aim}`. */
function aimedCardText(command: { characterId: string; letter?: string; cardFrom?: string }, project: ProjectDocument): string {
    return command.cardFrom === undefined ? cardText(cardOf(command), project) : valueText(command.cardFrom, project)
}

/** A decision's value as a tag writes it, `{Aim}`. */
function valueText(decisionId: string, project: ProjectDocument): string {
    return `{${nameOf(project.decisions, decisionId)}}`
}

/** A card as written, `Rat A`, `Bryn`: `?` for a character missing from the story. */
function cardText(card: CardRef, project: ProjectDocument): string {
    return cardName(project.characters, card) ?? '?'
}

const foesText: CommandText<'foes'> = (command, project) =>
    `foes: ${command.members.length === 0 ? 'none' : command.members.map(member => pictureWords(member, project)).join(', ')}`

const partyText: CommandText<'party'> = (command, project) => {
    const members = command.members.length === 0 ? 'none' : command.members.map(member => pictureWords(member, project)).join(', ')

    return `party: ${members}${command.atTop === true ? ' at the top' : ''}${command.hiddenWhileWalking === true ? ', hidden while walking' : ''}`
}

const COMMAND_TEXTS: { [Type in StageCommand['type']]: CommandText<Type> } = {
    background: backgroundText,
    transition: effectText,
    shake: aimedText,
    flash: aimedText,
    fade: effectText,
    tint: effectText,
    continued: command => `to be continued: ${command.text ?? 'none'}`,
    place: command => `place: ${command.name ?? 'none'}`,
    checkParty: () => 'check party',
    gameMode: lockText,
    noGoingBack: lockText,
    textMode: command => `text: ${command.mode}`,
    clear: () => 'clear',
    illustration: illustrationText,
    music: (command, project) => command.musicId === null
        ? 'music: stop'
        : `music: ${nameOf(project.music, command.musicId)}${command.once === true ? ', once' : ''}`,
    sound: soundText,
    voice: soundText,
    video: (command, project) => `video: ${nameOf(project.videos, command.videoId)}`,
    enter: enterText,
    exit: (command, project) => `exit: ${joined(characterName(command.characterId, project), animationWords(command.animation))}`,
    move: moveText,
    expression: expressionText,
    wait: command => `wait: ${String(command.seconds)}`,
    party: partyText,
    frame: layeredText,
    overlay: layeredText,
    foes: foesText,
    removeFoes: (command, project) => `foes: remove ${[
        ...command.foes.map(foe => cardText(foe, project)),
        ...(command.cardsFrom ?? []).map(decisionId => valueText(decisionId, project)),
    ].join(', ')}`,
    addFoe: (command, project) => `foes: add ${
        command.byValue === undefined ? pictureWords(command.member, project) : valueText(command.byValue.decisionId, project)
    }`,
}

/** A stage command as the storyboard shows it, in the words of its tag: `bg: Rooftop`, `enter: Marie left happy`. */
export function describeStageCommand(command: StageCommand, project: ProjectDocument): string {
    const describe = COMMAND_TEXTS[command.type] as CommandText<StageCommand['type']>

    return describe(command, project)
}
