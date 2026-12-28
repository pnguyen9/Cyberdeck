import type { AnimationSpec, CardRef, CharacterPicture, Placement, StageCommand, ValueAround } from './storyFormat'
import {
    array,
    boolean,
    duration,
    fail,
    finiteNumber,
    nullable,
    object,
    oneOf,
    percentage,
    record,
    string,
    withFlag,
    withOptional,
    type Check,
} from './documentChecks'

/** A picture a decision's value names, `[card1: {Drawn}]` or `[foe: attack-{Foe}]`: the decision and the words around it, kept only when there are. */
function withValueFrom<Shape extends object>(check: Check<Shape>): Check<Shape & { from?: string; around?: ValueAround }> {
    return withOptional('around', object({ before: string, after: string }), withOptional('from', string, check))
}


/** An effect aimed at one character, `[shake: Bryn]`, or a foe's card, `[shake: Rat A]`: the character and the letter, each kept only when there is one. */
function aimed<Shape extends object>(check: Check<Shape>): Check<Shape & { characterId?: string; letter?: string; cardFrom?: string }> {
    return withOptional('cardFrom', string, withOptional('letter', string, withOptional('characterId', string, check)))
}

/** A frame or an overlay laid on a card: its letter, and the decision whose value names the card, each kept only when there is one. */
function onCard<Shape extends object>(check: Check<Shape>): Check<Shape & { letter?: string; cardFrom?: string }> {
    return withOptional('cardFrom', string, withOptional('letter', string, check))
}

/** A card named, `Rat A`: its character, and its letter when it has one. */
const cardRef: Check<CardRef> = withOptional('letter', string, object({ characterId: string }))

const characterPicture: Check<CharacterPicture> = object({ characterId: string, expressionId: string })

/** `[foes: add {Kind}]`: each value's picture, by the value's identifier. */
const picturesByValue: Check<Record<string, CharacterPicture>> = (value, path) =>
    Object.fromEntries(Object.entries(record(value, path)).map(([valueId, picture]) => [valueId, characterPicture(picture, `${path}.${valueId}`)]))

export const animationKind = oneOf('instant', 'fade', 'slide-from-left', 'slide-from-right', 'slide-to-left', 'slide-to-right')
export const facing = oneOf('left', 'right')
const depth = oneOf('near', 'middle', 'far')

const animation: Check<AnimationSpec> = object({ kind: nullable(animationKind), durationMs: nullable(duration), wait: boolean })

const placement: Check<Placement> = (value, path) => {
    const fields = record(value, path)

    switch (fields.type) {
        case 'auto':
            return { type: 'auto' }
        case 'preset':
            return { type: 'preset', presetId: string(fields.presetId, `${path}.presetId`) }
        case 'exact':
            return { type: 'exact', x: percentage(fields.x, `${path}.x`) }
        default:
            return fail(`${path}.type`, 'auto, preset or exact')
    }
}

/**
 * A move back to the middle depth names where to. `middle` alone is the centre in the text, so a move
 * to the middle depth that keeps its place could neither be written nor read back as it is. The
 * importer never makes one. `[move: marie 25% middle]` says where.
 */
function movesSomewhere(check: Check<Extract<StageCommand, { type: 'move' }>>): Check<Extract<StageCommand, { type: 'move' }>> {
    return (value, path) => {
        const move = check(value, path)

        return move.placement === null && move.depth === 'middle'
            ? fail(`${path}.placement`, 'a position, which a move to the middle depth names')
            : move
    }
}

const STAGE_COMMANDS: { [Type in StageCommand['type']]: Check<Extract<StageCommand, { type: Type }>> } = {
    background: withValueFrom(object({ type: oneOf('background'), backgroundId: string })),
    transition: object({ type: oneOf('transition'), name: string, durationMs: nullable(duration) }),
    shake: aimed(object({ type: oneOf('shake'), strength: oneOf('light', 'strong'), durationMs: nullable(duration) })),
    flash: aimed(object({ type: oneOf('flash'), color: oneOf('white', 'red', 'black'), durationMs: nullable(duration) })),
    fade: object({ type: oneOf('fade'), direction: oneOf('out', 'in'), color: oneOf('black', 'white'), durationMs: nullable(duration) }),
    tint: object({ type: oneOf('tint'), tint: nullable(oneOf('sepia', 'night', 'grey')) }),
    continued: object({ type: oneOf('continued'), text: nullable(string) }),
    gameMode: withFlag('untilEnding', object({ type: oneOf('gameMode'), on: boolean })),
    noGoingBack: withFlag('untilEnding', object({ type: oneOf('noGoingBack'), on: boolean })),
    textMode: object({ type: oneOf('textMode'), mode: oneOf('box', 'full') }),
    clear: object({ type: oneOf('clear') }),
    illustration: withValueFrom(object({ type: oneOf('illustration'), illustrationId: nullable(string) })),
    music: withFlag('once', object({ type: oneOf('music'), musicId: nullable(string) })),
    sound: object({ type: oneOf('sound'), soundId: string }),
    voice: object({ type: oneOf('voice'), soundId: string }),
    video: object({ type: oneOf('video'), videoId: string }),
    enter: withValueFrom(
        object({
            type: oneOf('enter'),
            characterId: string,
            expressionId: string,
            placement,
            facing: nullable(facing),
            depth: nullable(depth),
            animation,
        }),
    ),
    exit: object({ type: oneOf('exit'), characterId: string, animation }),
    move: movesSomewhere(
        object({ type: oneOf('move'), characterId: string, placement: nullable(placement), depth: nullable(depth), animation }),
    ),
    expression: withOptional(
        'turn',
        withFlag('wait', object({ durationMs: duration })),
        withValueFrom(object({ type: oneOf('expression'), characterId: string, expressionId: string })),
    ),
    wait: object({
        type: oneOf('wait'),
        seconds: (value, path) =>
            finiteNumber(value, path) >= 0 && (value as number) <= 600 ? (value as number) : fail(path, 'at most ten minutes, in seconds'),
    }),
    party: withFlag('hiddenWhileWalking', withFlag('atTop', object({ type: oneOf('party'), members: array(characterPicture) }))),
    place: object({ type: oneOf('place'), name: nullable(string) }),
    checkParty: object({ type: oneOf('checkParty') }),
    frame: onCard(object({ type: oneOf('frame'), characterId: string, picture: nullable(characterPicture) })),
    overlay: withOptional(
        'change',
        oneOf('add', 'remove'),
        onCard(withFlag('behind', object({ type: oneOf('overlay'), characterId: string, picture: nullable(characterPicture) }))),
    ),
    foes: object({ type: oneOf('foes'), members: array(characterPicture) }),
    removeFoes: withOptional('cardsFrom', array(string), object({ type: oneOf('removeFoes'), foes: array(cardRef) })),
    addFoe: withOptional(
        'byValue',
        object({ decisionId: string, members: picturesByValue }),
        object({ type: oneOf('addFoe'), member: characterPicture }),
    ),
}

export const stageCommand: Check<StageCommand> = (value, path) => {
    const type = record(value, path).type
    const check = Object.hasOwn(STAGE_COMMANDS, type as string) ? STAGE_COMMANDS[type as StageCommand['type']] : undefined

    return check === undefined ? fail(`${path}.type`, 'a stage command') : check(value, path)
}

