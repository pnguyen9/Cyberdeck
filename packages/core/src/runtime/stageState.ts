import type {
    AnimationKind,
    AnimationSpec,
    CharacterPicture,
    Depth,
    Facing,
    FadeColor,
    GaugeLook,
    Placement,
    PositionPreset,
    StageCommand,
    StageDefaults,
    StoredGauge,
    TintName,
} from '../format/storyFormat'
import { omit } from '../shared/omit'
import { withLayer, withMemberPicture, type LayersByCharacter } from './characterLayers'
import { partyInOrder } from './partyOrder'
import { letteredFoes, withFoeAdded, withFoePicture, withoutFoes, type FoeOnStage } from './foeCards'

/** An animation with the project defaults filled in. */
export interface ResolvedAnimation {
    kind: AnimationKind
    durationMs: number
    wait: boolean
}

export interface CharacterOnStage {
    characterId: string
    expressionId: string
    /** Centre of the character, in percent of the stage width. */
    x: number
    /** As the text chose. Null lets `effectiveFacing` turn the character towards the middle. */
    facing: Facing | null
    depth: Depth
    entrance: ResolvedAnimation
    /** Duration of the glide to the current `x`. 0 to jump. */
    moveDurationMs: number
    /** Set when the last change of picture turned it over, `flip`: how long that takes. */
    turnMs?: number
}

/** How a background appears: `fade`, `black` or `white`. Any other name is a cut. */
export interface BackgroundTransition {
    name: string
    durationMs: number
}

/** Durations of what the text leaves to the player. */
export const EFFECT_DEFAULTS = { transitionMs: 800, shakeMs: 500, flashMs: 300, fadeMs: 1000 } as const

/** A lock on going back, saving and loading: for good, or until the player has reached an ending of the game. */
export type StageLock = 'always' | 'untilEnding'

/** Whether a value is a lock, as a save holds it. */
export function isStageLock(value: unknown): value is StageLock {
    return value === 'always' || value === 'untilEnding'
}

/** The lock a `[game mode]` or `[no going back]` tag sets, null for one turning it off. */
function lockOf(command: { on: boolean; untilEnding?: true }): StageLock | null {
    return command.on ? (command.untilEnding === true ? 'untilEnding' : 'always') : null
}

/** Whether choices made on this stage are points of the map: not in a part played as a game. */
export function makesMapPoints(stage: Pick<StageState, 'gameMode'>): boolean {
    return stage.gameMode === null
}

/**
 * Which lock forbids going back, saving and loading at this point, knowing whether an ending was
 * reached. A part played as a game comes first, then a part played forward only. Null when the
 * player is free.
 */
export function stageLockOf(
    stage: Pick<StageState, 'gameMode' | 'noGoingBack'>,
    hasReachedEnding: boolean,
): 'gameMode' | 'noGoingBack' | null {
    const holds = (lock: StageLock | null) => lock === 'always' || (lock === 'untilEnding' && !hasReachedEnding)

    return holds(stage.gameMode) ? 'gameMode' : holds(stage.noGoingBack) ? 'noGoingBack' : null
}

export function isStageLocked(stage: Pick<StageState, 'gameMode' | 'noGoingBack'>, hasReachedEnding: boolean): boolean {
    return stageLockOf(stage, hasReachedEnding) !== null
}

/** What the player sees and hears, apart from the text. Never modified: each change gives a new state. */
export interface StageState {
    backgroundId: string | null
    /** How the current background appeared, from the transition announced before it. */
    backgroundTransition: BackgroundTransition | null
    /** Announced by a transition command, used by the next background change. */
    nextTransition: BackgroundTransition | null
    /** The colour covering the screen after a fade out, until a fade in, and how long the last fade took. */
    cover: FadeColor | null
    coverFadeMs: number
    tint: TintName | null
    /**
     * What a game missing chapters says on running out of them, as the story last wrote it. Null for
     * the default text.
     */
    continuedText: string | null
    /** In a part played as a game, `[game mode]`: no going back, saving or loading, no points on the map. */
    gameMode: StageLock | null
    /** In a part played forward only, `[no going back]`: no going back, saving or loading. */
    noGoingBack: StageLock | null
    /** Over the whole stage, backgrounds and characters, until taken away. */
    illustrationId: string | null
    /** Text in a box, or over the whole screen: there, the pages of one screen pile up. */
    textMode: 'box' | 'full'
    /** The pages of the screen of full-screen text, oldest first: past a few, a new screen begins. */
    screenfulPageIds: readonly string[]
    musicId: string | null
    /**
     * The music plays once, `[music: victory, once]`: how many tracks were asked to play once in a row, so that the same
     * track asked again starts again. Absent or 0 for music in a loop. Since 3.13.1.
     */
    musicOnce?: number
    characters: CharacterOnStage[]
    /** How each character last left, for the interface to animate the exit. */
    departures: Readonly<Record<string, ResolvedAnimation>>
    /** Counters shown as bars, in the order they came. The runtime says what each shows. Since 3.3. */
    gauges: readonly GaugeOnStage[]
    /** The party's cards, `[party]`, in order: each member and the picture its card shows. Since 3.13. */
    party: readonly CharacterPicture[]
    /**
     * The order the player set the party in, by character, from the party check: each party the story sets after
     * follows it, a member joining standing last. Absent until the player sets one. Since 3.16.
     */
    partyOrder?: readonly string[]
    /** The party's row runs along the top edge of the stage, `[party: … at the top]`, not along the bottom. Since 3.13. */
    partyAtTop: boolean
    /** The party's cards are not shown beside a walk's or a street's view, `[party: …, hidden while walking]`. Since 3.13. */
    partyHiddenWhileWalking: boolean
    /** The name of the place heading the text box, `[place: School rooftop]`, as the text last wrote it. Null for none. Since 3.13. */
    place: string | null
    /** Frames and overlays laid on characters and foes' cards, `[frame]` and `[overlay]`, until taken away, by `cardKey`. Since 3.13. */
    layers: LayersByCharacter
    /** The foes' cards, `[foes]`, in order: each foe, its letter among others of its character, and the picture its card shows. Since 3.13. */
    foes: readonly FoeOnStage[]
}

/** A counter shown as a bar, and how. */
export interface GaugeOnStage {
    counterId: string
    look: GaugeLook
}

/** A gauge shown, taken away, or every one taken away: a gauge shown again keeps its place among the others. */
export function withGauge(stage: StageState, gauge: StoredGauge): StageState {
    if (gauge.counterId === null) {
        return stage.gauges.length === 0 ? stage : { ...stage, gauges: [] }
    }
    const counterId = gauge.counterId
    const others = stage.gauges.filter(shown => shown.counterId !== counterId)

    if (gauge.shown === null) {
        return others.length === stage.gauges.length ? stage : { ...stage, gauges: others }
    }
    const look = gauge.shown

    return stage.gauges.some(shown => shown.counterId === counterId)
        ? { ...stage, gauges: stage.gauges.map(shown => shown.counterId === counterId ? { counterId, look } : shown) }
        : { ...stage, gauges: [...stage.gauges, { counterId, look }] }
}

/** The music asked for: in a loop, or once, counted among the tracks played once in a row. */
function withMusic(stage: StageState, command: Extract<StageCommand, { type: 'music' }>): StageState {
    const { musicOnce, ...others } = stage

    return command.once === true ? { ...others, musicId: command.musicId, musicOnce: (musicOnce ?? 0) + 1 } : { ...others, musicId: command.musicId }
}

export const EMPTY_STAGE: StageState = {
    backgroundId: null,
    backgroundTransition: null,
    nextTransition: null,
    cover: null,
    coverFadeMs: 0,
    tint: null,
    continuedText: null,
    gameMode: null,
    noGoingBack: null,
    illustrationId: null,
    textMode: 'box',
    screenfulPageIds: [],
    musicId: null,
    characters: [],
    departures: {},
    gauges: [],
    party: [],
    partyAtTop: false,
    partyHiddenWhileWalking: false,
    place: null,
    layers: {},
    foes: [],
}

/** What applying commands needs from the project. */
export interface StageContext {
    presetX: (presetId: string) => number | undefined
    defaults: StageDefaults
}

export function createStageContext(project: { positions: PositionPreset[]; stageDefaults: StageDefaults }): StageContext {
    const presets = new Map(project.positions.map(preset => [preset.id, preset.x]))

    return { presetX: presetId => presets.get(presetId), defaults: project.stageDefaults }
}

/**
 * Spots taken in turn by characters entering without a position: the first on the left, the
 * second on the right, so that two characters face each other, then the centre, then the edges.
 */
const AUTOMATIC_SLOTS = ['position-left', 'position-right', 'position-center', 'position-far-left', 'position-far-right']
const CENTER_X = 50
/** Two characters closer than this, in percent of the stage width, share a spot. */
const SAME_SPOT_DISTANCE = 5

/** The text's choice, else towards the middle of the stage: a character on the left looks right. */
export function effectiveFacing(character: CharacterOnStage): Facing | null {
    if (character.facing !== null) {
        return character.facing
    }

    if (character.x < CENTER_X) {
        return 'right'
    }
    return character.x > CENTER_X ? 'left' : null
}

/** Applies a command. Pauses are the typewriter's business and leave the stage unchanged. */
export function applyStageCommand(stage: StageState, command: StageCommand, context: StageContext): StageState {
    switch (command.type) {
        case 'background':
            return { ...stage, backgroundId: command.backgroundId, backgroundTransition: stage.nextTransition, nextTransition: null }
        case 'transition':
            return { ...stage, nextTransition: { name: command.name, durationMs: command.durationMs ?? EFFECT_DEFAULTS.transitionMs } }
        case 'fade':
            return {
                ...stage,
                cover: command.direction === 'out' ? command.color : null,
                coverFadeMs: command.durationMs ?? EFFECT_DEFAULTS.fadeMs,
            }
        case 'tint':
            return { ...stage, tint: command.tint }
        case 'continued':
            return { ...stage, continuedText: command.text }
        case 'place':
            return { ...stage, place: command.name }
        case 'gameMode':
            return { ...stage, gameMode: lockOf(command) }
        case 'noGoingBack':
            return { ...stage, noGoingBack: lockOf(command) }
        case 'textMode':
            return command.mode === stage.textMode ? stage : { ...stage, textMode: command.mode, screenfulPageIds: [] }
        case 'clear':
            return { ...stage, screenfulPageIds: [] }
        case 'illustration':
            return { ...stage, illustrationId: command.illustrationId }
        case 'music':
            return withMusic(stage, command)
        case 'sound':
        case 'voice':
        case 'video':
        case 'shake':
        case 'flash':
        case 'checkParty':
            // Played by the interface as the command is reached: nothing stays on stage.
            return stage
        case 'enter': {
            const others = stage.characters.filter(onStage => onStage.characterId !== command.characterId)
            const character: CharacterOnStage = {
                characterId: command.characterId,
                expressionId: command.expressionId,
                x: placementX(command.placement, others, context),
                facing: command.facing,
                depth: command.depth ?? 'middle',
                entrance: resolveAnimation(command.animation, context.defaults.enter),
                moveDurationMs: 0,
            }

            return { ...stage, characters: [...others, character] }
        }
        case 'exit':
            if (!stage.characters.some(onStage => onStage.characterId === command.characterId)) {
                return stage
            }
            return {
                ...stage,
                characters: stage.characters.filter(onStage => onStage.characterId !== command.characterId),
                departures: { ...stage.departures, [command.characterId]: resolveAnimation(command.animation, context.defaults.exit) },
            }
        case 'move': {
            const othersOnStage = stage.characters.filter(other => other.characterId !== command.characterId)

            return updateCharacter(stage, command.characterId, onStage => ({
                ...onStage,
                x: command.placement === null ? onStage.x : placementX(command.placement, othersOnStage, context),
                depth: command.depth ?? onStage.depth,
                moveDurationMs: command.animation.kind === 'instant' ? 0 : command.animation.durationMs ?? context.defaults.move.durationMs,
            }))
        }
        case 'expression':
            return updateCharacter(withPartyPicture(stage, command), command.characterId, onStage => {
                const changed = omit(onStage, 'turnMs')

                return {
                    ...changed,
                    expressionId: command.expressionId,
                    ...(command.turn === undefined ? {} : { turnMs: command.turn.durationMs }),
                }
            })
        case 'wait':
            return stage
        default:
            return withCards(stage, command)
    }
}

/** The party's and the foes' cards, and the frames and overlays laid on characters and cards, as a command changes them. */
function withCards(stage: StageState, command: Extract<StageCommand, { type: 'party' | 'foes' | 'removeFoes' | 'addFoe' | 'frame' | 'overlay' }>): StageState {
    switch (command.type) {
        case 'party':
            return {
                ...stage,
                party: partyInOrder(command.members, stage.partyOrder),
                partyAtTop: command.atTop === true,
                partyHiddenWhileWalking: command.hiddenWhileWalking === true,
            }
        case 'foes':
            return { ...stage, foes: letteredFoes(command.members) }
        case 'removeFoes':
            return { ...stage, foes: withoutFoes(stage.foes, command.foes) }
        case 'addFoe':
            return { ...stage, foes: withFoeAdded(stage.foes, command.member) }
        default:
            return { ...stage, layers: withLayer(stage.layers, command) }
    }
}

/** Pages one screen of full-screen text holds before a new one begins: two lines each, under the speaker's plate. */
export const PAGES_PER_SCREENFUL = 5

/** A page shown: in full-screen text, it joins the screen, or begins a new one when the screen is full. */
export function showPage(stage: StageState, pageId: string): StageState {
    if (stage.textMode !== 'full') {
        return stage
    }
    return {
        ...stage,
        screenfulPageIds: stage.screenfulPageIds.length >= PAGES_PER_SCREENFUL ? [pageId] : [...stage.screenfulPageIds, pageId],
    }
}

/**
 * How long the typewriter holds the text for this command, played on `stage`: pauses, and animations the text waits for.
 * A fade that leaves the screen as it is, out to the colour already covering it or in with nothing covering it, holds nothing.
 */
export function waitMillisecondsOf(command: StageCommand, context: StageContext, stage: Pick<StageState, 'cover'>): number {
    switch (command.type) {
        case 'wait':
            return command.seconds * 1000
        case 'fade': {
            const coverAfter = command.direction === 'out' ? command.color : null

            return coverAfter === stage.cover ? 0 : command.durationMs ?? EFFECT_DEFAULTS.fadeMs
        }
        case 'enter':
        case 'exit': {
            const animation = resolveAnimation(command.animation, context.defaults[command.type])

            return animation.wait && animation.kind !== 'instant' ? animation.durationMs : 0
        }
        case 'expression':
            return command.turn?.wait === true ? command.turn.durationMs : 0
        case 'move':
            return command.animation.wait && command.animation.kind !== 'instant'
                ? command.animation.durationMs ?? context.defaults.move.durationMs
                : 0
        default:
            return 0
    }
}

/** How long the typewriter holds the text for these commands, played in turn from `stage`. */
export function totalWaitMillisecondsOf(commands: readonly StageCommand[], stage: StageState, context: StageContext): number {
    let total = 0
    let current = stage

    for (const command of commands) {
        total += waitMillisecondsOf(command, context, current)
        current = applyStageCommand(current, command, context)
    }
    return total
}

function resolveAnimation(animation: AnimationSpec, defaults: { kind: AnimationKind; durationMs: number }): ResolvedAnimation {
    return { kind: animation.kind ?? defaults.kind, durationMs: animation.durationMs ?? defaults.durationMs, wait: animation.wait }
}

function placementX(placement: Placement, others: CharacterOnStage[], context: StageContext): number {
    switch (placement.type) {
        case 'exact':
            return placement.x
        case 'preset':
            return context.presetX(placement.presetId) ?? CENTER_X
        case 'auto': {
            const isFree = (slotX: number) => others.every(other => Math.abs(other.x - slotX) >= SAME_SPOT_DISTANCE)
            const freeSlot = AUTOMATIC_SLOTS.map(slot => context.presetX(slot)).find(slotX => slotX !== undefined && isFree(slotX))

            return freeSlot ?? CENTER_X
        }
    }
}

/** A party member's card, and a foe's, shows the picture its character changes to, on the stage or not. */
function withPartyPicture(stage: StageState, command: Extract<StageCommand, { type: 'expression' }>): StageState {
    const picture = { characterId: command.characterId, expressionId: command.expressionId }
    const party = withMemberPicture(stage.party, picture)
    const foes = withFoePicture(stage.foes, picture)

    return party === stage.party && foes === stage.foes ? stage : { ...stage, party, foes }
}

function updateCharacter(stage: StageState, characterId: string, update: (character: CharacterOnStage) => CharacterOnStage): StageState {
    if (!stage.characters.some(onStage => onStage.characterId === characterId)) {
        return stage
    }
    return { ...stage, characters: stage.characters.map(onStage => onStage.characterId === characterId ? update(onStage) : onStage) }
}
