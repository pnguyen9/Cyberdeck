import type { Gendered } from './grammaticalGender'

/**
 * The stage and the files a project holds, as stored in its documents: characters and their
 * expressions, backgrounds, music, sounds and videos, positions, and the commands that change the
 * stage.
 */

/** A file of the project: an image or a sound, stored as `assets/<id>` whatever its original name. */
export interface Asset {
    id: string
    /** As the author named it, shown in the editor only. */
    fileName: string
    mediaType: string
    byteSize: number
}

/** `assetId` is null until the author gives the entry a file: the player then shows a placeholder. */
export interface Expression {
    id: string
    name: string
    assetId: string | null
}

export type Facing = 'left' | 'right'

/** A character may have a grammatical gender in each language, `[character: Bryn (feminine)]`, which its values agree with. */
export interface Character extends Gendered {
    id: string
    /** Shown as the speaker, as first written: `Marie`. */
    name: string
    expressions: Expression[]
    /**
     * The way the sprites were drawn looking, so that the player can mirror them to face another
     * character. Null for sprites facing the viewer, or that must not be mirrored (a badge, a hair
     * parting): they are shown as drawn.
     */
    drawnFacing: Facing | null
    /** The colour of the name on their plate, `#rrggbb`. Absent for the plate's own colour. Since 1.5. */
    nameColor?: string
    /** How the character's pictures are drawn, when not as the project's: see `Framing`. Since 3.2. */
    framing?: Framing
    /**
     * The character whose pictures it shows, `[character: card1 = card]`: an expression with no file
     * of its own shows that character's of the same name. Look-alikes, cards on a table. Since 2.1.
     */
    picturesFrom?: string
    /**
     * The name players read in each language, by language code, `[character: Moth as Teigne]` in the French text:
     * the speaker's plate and the character's card show it there. Absent where the language gives none. Since 3.13.
     */
    named?: Record<string, string>
}

/** The file an expression shows: its own, or that of the expression of the same name of the character it takes its pictures from. */
export function expressionAssetId(
    characters: readonly Character[],
    character: Character | undefined,
    expression: Expression | undefined,
): string | null {
    if (expression === undefined) {
        return null
    }

    if (expression.assetId !== null || character?.picturesFrom === undefined) {
        return expression.assetId
    }
    const lender = characters.find(candidate => candidate.id === character.picturesFrom)
    const name = expression.name.trim().toLowerCase()

    return lender?.expressions.find(candidate => candidate.name.trim().toLowerCase() === name)?.assetId ?? null
}

/** Picture frames of the text box and the name plate: images of the project, stretched by their edges. Since 1.5. */
export interface Frames {
    textBox: string | null
    namePlate: string | null
}

/** A named spot on the stage, like a CSS position: `x` is the percentage of the stage width at the character's centre. */
export interface PositionPreset {
    id: string
    name: string
    x: number
}

/**
 * Positions every project starts with. Their identifiers are fixed, so that automatic layout can
 * rely on them.
 */
export const DEFAULT_POSITION_PRESETS: readonly PositionPreset[] = [
    { id: 'position-far-left', name: 'far-left', x: 10 },
    { id: 'position-left', name: 'left', x: 25 },
    { id: 'position-center', name: 'center', x: 50 },
    { id: 'position-right', name: 'right', x: 75 },
    { id: 'position-far-right', name: 'far-right', x: 90 },
]

export type AnimationKind =
    | 'instant'
    | 'fade'
    | 'slide-from-left'
    | 'slide-from-right'
    | 'slide-to-left'
    | 'slide-to-right'

/** How a character enters, leaves or moves. Null fields take the project default, so that changing a default changes every scene. */
export interface AnimationSpec {
    kind: AnimationKind | null
    durationMs: number | null
    /** Holds the text until the animation ends. */
    wait: boolean
}

export interface StageDefaults {
    enter: { kind: AnimationKind; durationMs: number }
    exit: { kind: AnimationKind; durationMs: number }
    move: { durationMs: number }
}

export const DEFAULT_STAGE_DEFAULTS: StageDefaults = {
    enter: { kind: 'fade', durationMs: 400 },
    exit: { kind: 'fade', durationMs: 400 },
    move: { durationMs: 600 },
}

/** Where a character stands: chosen by the player (`auto`), a preset, or an exact percentage of the stage width. */
export type Placement =
    | { type: 'auto' }
    | { type: 'preset'; presetId: string }
    | { type: 'exact'; x: number }

export interface Background {
    id: string
    name: string
    assetId: string | null
}

export interface MusicTrack {
    id: string
    name: string
    assetId: string | null
}

/**
 * A full-screen picture of a key moment, shown over the stage. Players collect those they have seen
 * in a gallery. Since 1.1.
 */
export interface Illustration {
    id: string
    name: string
    assetId: string | null
}

/**
 * A font the project's CSS may name, `font-family: "Cinzel"`: named after its file, created when the
 * file is added. `widthScale` is how much wider than the text box's font it draws text, measured
 * when added, so that pages in it are cut to fit. Since 1.2.
 */
export interface FontEntry {
    id: string
    name: string
    assetId: string | null
    widthScale: number
}

/** A sound effect, played once where it is named: a door, a phone, footsteps. Since 1.1. */
export interface SoundEffect {
    id: string
    name: string
    assetId: string | null
}

/** A video played over the whole screen where it is named: an opening, a cutscene. Since 1.3. */
export interface VideoClip {
    id: string
    name: string
    assetId: string | null
    /** Its captions, a WebVTT file shown over it when the player wants them. Since 1.4. */
    captionsAssetId?: string
}

/**
 * How characters' pictures are drawn.
 * - `fullBody`: head to feet, standing on the bottom of the stage, at most as tall as the stage.
 * - `upperBody`: as most Japanese visual novels draw them. The picture has a set height, taller than
 *   the stage, with the head near the top and the rest going past the bottom. `near` and `far` zoom
 *   around the face, where `fullBody` zooms from the feet.
 */
export type Framing = 'fullBody' | 'upperBody'

/** How close to the player a character stands: nearer is larger and in front. Since 1.1. */
export type Depth = 'near' | 'middle' | 'far'

export type ShakeStrength = 'light' | 'strong'
export type FlashColor = 'white' | 'red' | 'black'
export type FadeColor = 'black' | 'white'
/** A filter over the whole stage: sepia for a memory, night, grey. */
export type TintName = 'sepia' | 'night' | 'grey'

/**
 * `[foe: attack-{Foe}]`: the words around the value naming a picture, `attack-` before it, nothing after it, so that the
 * picture shown is `attack-rat` while `Foe` holds `rat`. Absent for a picture named by the value alone. Since 3.13.
 */
export interface ValueAround {
    before: string
    after: string
}

/** What a page or a stage node does to the stage, by identifier. Null durations take the player's defaults. */
export type StageCommand =
    /**
     * `from` is the decision whose value names the background, as in `[bg: {Place}]`. `backgroundId`
     * is then the background of its first value. Since 2.1.
     */
    | { type: 'background'; backgroundId: string; from?: string; around?: ValueAround }
    /**
     * Announces how the next background appears: `fade`, through `black` or `white`. Players treat
     * names they do not know as a cut.
     */
    | { type: 'transition'; name: string; durationMs: number | null }
    /** Null stops the music. `once`: the track plays once, not in a loop, then the music is silent. Since 3.13.1. */
    | { type: 'music'; musicId: string | null; once?: true }
    /** Played once, over the music. It changes nothing on stage. */
    | { type: 'sound'; soundId: string }
    /** A line spoken, one of the project's sounds: played like a sound, but stopped as the player moves on. Since 1.3. */
    | { type: 'voice'; soundId: string }
    /** Played over the whole screen. The text waits until it ends or the player skips it. Since 1.3. */
    | { type: 'video'; videoId: string }
    /**
     * Played once, like a sound: the stage trembles, or a colour flashes over it. With `characterId`, only
     * that character does, on the stage and on its party card: `[shake: Bryn]`, `[flash: red on Bryn]`;
     * with `letter` too, only that foe's card: `[shake: Rat A]`. Aimed since 3.13. With `cardFrom`, the card a decision's
     * value names as the effect plays, `[flash: red on {Aim}]` (`characterId` empty). Since 3.14.
     */
    | { type: 'shake'; strength: ShakeStrength; durationMs: number | null; characterId?: string; letter?: string; cardFrom?: string }
    | { type: 'flash'; color: FlashColor; durationMs: number | null; characterId?: string; letter?: string; cardFrom?: string }
    /**
     * The screen covered with a colour (`out`) or uncovered (`in`). The text waits for the fade.
     * Since 1.1.
     */
    | { type: 'fade'; direction: 'out' | 'in'; color: FadeColor; durationMs: number | null }
    /** Holds until changed. Null removes it. Since 1.1. */
    | { type: 'tint'; tint: TintName | null }
    /**
     * What players read when the game runs out of the chapters installed, until another one says
     * otherwise. Null for the default text.
     */
    | { type: 'continued'; text: string | null }
    /**
     * A part played as a game, until turned off. The player cannot go back, save or load, and the map
     * shows no points for it. With `untilEnding`, the lock lifts once the player has reached an ending
     * of the game. Since 3.2.
     */
    | { type: 'gameMode'; on: boolean; untilEnding?: true }
    /** A part played forward only: no going back, saving or loading, the map recorded as usual. Since 3.2. */
    | { type: 'noGoingBack'; on: boolean; untilEnding?: true }
    /** Text in a box at the bottom, or over the whole screen, pages piling up until cleared. Since 1.1. */
    | { type: 'textMode'; mode: 'box' | 'full' }
    /** Starts a new screen of full-screen text. Since 1.1. */
    | { type: 'clear' }
    /** Shown over the whole stage until another one, or null to take it away. Since 1.1. */
    | { type: 'illustration'; illustrationId: string | null; from?: string; around?: ValueAround }
    /**
     * When `facing` is null, the player turns the character towards the middle of the stage. When
     * `depth` is null, the character stands at the middle depth.
     */
    | {
        type: 'enter'
        characterId: string
        expressionId: string
        placement: Placement
        facing: Facing | null
        depth: Depth | null
        animation: AnimationSpec
        from?: string
        around?: ValueAround
    }
    | { type: 'exit'; characterId: string; animation: AnimationSpec }
    /** A null placement or depth keeps the current one. At least one of them is given. */
    | { type: 'move'; characterId: string; placement: Placement | null; depth: Depth | null; animation: AnimationSpec }
    /** `turn`: the picture turns over to the new one, as a card does, holding the text if `wait`. Since 3.1. */
    | { type: 'expression'; characterId: string; expressionId: string; from?: string; around?: ValueAround; turn?: PictureTurn }
    /** Pauses the typewriter, and holds the tags written after it until it is over. */
    | { type: 'wait'; seconds: number }
    /**
     * `[party: Bryn, Ash hurt, Wren]`: the party's cards along the bottom of the stage, in this order, each
     * with its character's picture and the gauges shown on it, until another party. `at the top` after the
     * last member puts the row along the top edge instead. Beside a walk's or a street's view, the cards stand in
     * two columns either side of it, unless `hidden while walking` hides them there. `[party: none]` takes the
     * row away. Since 3.13.
     */
    | { type: 'party'; members: CharacterPicture[]; atTop?: true; hiddenWhileWalking?: true }
    /**
     * `[place: School rooftop]`: the name of the place heading the text box, until another place or `[place: none]`
     * (null). During a walk, the dungeon's name heads it instead. Since 3.13.
     */
    | { type: 'place'; name: string | null }
    /** `[check party]`: the party's cards shown full screen, every gauge on them, until the player closes them. Since 3.13. */
    | { type: 'checkParty' }
    /**
     * `[frame: Gilded on Wisp]`: a picture around a character, stretched by its edges with its corners
     * whole, on the stage and on its party card, until taken away (`none`). With `letter`, on that foe's
     * card: `[frame: Gilded on Rat A]`. Since 3.13. With `cardFrom`, on the card a decision's value names, `on {Aim}`. Since 3.14.
     */
    | { type: 'frame'; characterId: string; letter?: string; cardFrom?: string; picture: CharacterPicture | null }
    /**
     * `[overlay: Sparkles on Wisp]`, `behind Wisp`: a picture over a character or behind it, scaled to its
     * box, in place of those there, until taken away (`none`), on a foe's card with `letter`. Since 3.13. With `cardFrom`,
     * on the card a decision's value names, `on {Aim}`. Since 3.14. With `change`, one more over those there,
     * `[overlay: add Sparkles on Wisp]`, or that one alone taken away, `[overlay: remove Sparkles on Wisp]`. Since 3.20.
     */
    | {
        type: 'overlay'
        characterId: string
        letter?: string
        cardFrom?: string
        picture: CharacterPicture | null
        behind?: true
        change?: OverlayChange
    }
    /**
     * `[foes: Rat, Rat, Bat]`: the foes' cards along the top of the stage or of a framed view, in this order, each
     * with its character's picture and the gauges shown on it; a character there more than once is lettered on
     * each of its cards, `Rat A`, `Rat B`. `[foes: none]` takes the row away. Since 3.13.
     */
    | { type: 'foes'; members: CharacterPicture[] }
    /**
     * `[foes: remove Rat A, Bat]`: those foes' cards leave the row, the others keeping their letters. Since 3.13.
     * `cardsFrom`: the cards decisions' values name as it plays, `[foes: remove {Aim}]`. Since 3.14.
     */
    | { type: 'removeFoes'; foes: CardRef[]; cardsFrom?: string[] }
    /**
     * `[foes: add Rat]`, `[foes: add {Kind}]`: one more card at the end of the row, lettered as `[foes]` would letter
     * the whole row (a lone `Rat` becoming `Rat A` as `Rat B` enters), or after the last letter its character holds
     * there. `byValue`: the character the decision's value names as it plays, each value's picture by its identifier.
     * Since 3.14.
     */
    | { type: 'addFoe'; member: CharacterPicture; byValue?: { decisionId: string; members: Record<string, CharacterPicture> } }

/**
 * A card of the party's or the foes' row, as an effect, a frame, an overlay, a gauge or a choice names it: a character,
 * and for a foe lettered among others of its character, its letter (`Rat A`). Since 3.13.
 */
export interface CardRef {
    characterId: string
    letter?: string
}

/**
 * `[stats: Rat has HP 12, Speed 4]`: each card of this character in the foes' row has a counter of each of these, named
 * `HP of Rat A`, starting at its number as the card enters the row. Since 3.14.
 */
export interface FoeStats {
    characterId: string
    stats: FoeStat[]
    /**
     * `drawn twice as large`, `drawn 1.5 times as large`: how many times as large each card's sprite stands in a walk's
     * or a street's view as a foe of the usual size would, a boss towering over the others. 1 when absent. Since 3.15.
     */
    size?: number
}

/** The sizes a foe's sprite may be drawn at, `drawn … times as large`. */
export const FOE_SIZES = { least: 0.5, most: 3 } as const

/** `HP 12`: a counter each card gets, in its units, as a counter declared `HP = 12` counts. */
export interface FoeStat {
    name: string
    initial: number
    decimals?: number
}

/** The letters a character's foe cards take, in order, when it is in the foes' row more than once: at most 26 cards of one character. */
export const FOE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** The key of a card among the layers of the stage: the character's identifier, a lettered foe's followed by its letter. */
export function cardKey(card: CardRef): string {
    return card.letter === undefined ? card.characterId : `${card.characterId}/${card.letter}`
}

/** The card a command is aimed at or lays a picture on, `Rat A` or `Bryn`: its character, and its letter when it has one. */
export function cardOf(command: { characterId: string; letter?: string }): CardRef {
    return command.letter === undefined ? { characterId: command.characterId } : { characterId: command.characterId, letter: command.letter }
}

/** What `[overlay: add …]` and `[overlay: remove …]` do to the overlays already on a character. */
export type OverlayChange = 'add' | 'remove'

/**
 * A picture laid on a character, a frame or an overlay: the expression of the character whose pictures it
 * is, `normal` unless named, so that `sparkles.png` is the picture of `Sparkles`. Since 3.13.
 */
export interface CharacterPicture {
    characterId: string
    expressionId: string
}

/** The pictures a party's or the foes' cards, a frame or an overlay show. None for other commands, or for one taking a picture away. */
export function picturesLaidBy(command: StageCommand): CharacterPicture[] {
    switch (command.type) {
        case 'party':
        case 'foes':
            return command.members
        case 'addFoe':
            return [command.member, ...Object.values(command.byValue?.members ?? {})]
        case 'frame':
        case 'overlay':
            return command.picture === null ? [] : [command.picture]
        default:
            return []
    }
}

/** The character a command is aimed at or lays a picture on, beside those it shows: `[shake: Bryn]`, `[overlay: Sparkles on Wisp]`. */
export function characterAimedAt(command: StageCommand): string | undefined {
    return command.type === 'shake' || command.type === 'flash' || command.type === 'frame' || command.type === 'overlay'
        ? command.characterId
        : undefined
}

/** A command written after some text: it runs when the typewriter reaches `offset` in the page text. */
export type InlineStageCommand = StageCommand & { offset: number }

/** A picture turning over, `[card: {Drawn} flip 0.4s wait]`: how long it takes, and whether the text waits for it. */
export interface PictureTurn {
    durationMs: number
    wait?: true
}

/** The corners of the stage a gauge stands in. Bars in the same corner stack. */
export const GAUGE_PLACES = ['top left', 'top right', 'bottom left', 'bottom right'] as const
export type GaugePlace = typeof GAUGE_PLACES[number]
/** Where a gauge stands when its tag names no corner. */
export const DEFAULT_GAUGE_PLACE: GaugePlace = 'top left'
/**
 * A gauge's own colour. Without one, the gauge goes from green to gold to red as it empties, as
 * health does.
 */
export const GAUGE_COLORS = ['green', 'blue', 'red', 'gold', 'purple', 'pink'] as const
export type GaugeColor = typeof GAUGE_COLORS[number]
