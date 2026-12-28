import type {
    AnimationKind,
    Depth,
    Facing,
    FadeColor,
    FlashColor,
    OverlayChange,
    PictureTurn,
    ShakeStrength,
    TintName,
} from '../format/storyFormat'
import type { Directive } from './importTypes'

/**
 * A stage directive as the writer meant it, still with names: the import checks it, then the
 * storage resolves the names to registry entries.
 */
export type StageInstruction =
    | { type: 'background'; background: string }
    | { type: 'transition'; name: string; durationMs: number | null }
    | { type: 'music'; track: string | null; once?: true }
    | { type: 'sound'; sound: string }
    | { type: 'voice'; sound: string }
    | { type: 'video'; video: string }
    | {
        type: 'enter'
        character: string
        position: PositionWord | null
        facing: Facing | null
        depth: Depth | null
        expression: string | null
        animation: AnimationWords
    }
    | { type: 'exit'; character: string; animation: AnimationWords }
    | { type: 'move'; character: string; position: PositionWord | null; depth: Depth | null; animation: AnimationWords }
    | { type: 'expression'; character: string; expression: string; turn: PictureTurn | null }
    | { type: 'wait'; seconds: number }
    | { type: 'shake'; strength: ShakeStrength; durationMs: number | null; character: string | null }
    | { type: 'flash'; color: FlashColor; durationMs: number | null; character: string | null }
    | { type: 'fade'; direction: 'out' | 'in'; color: FadeColor; durationMs: number | null }
    | { type: 'tint'; tint: TintName | null }
    | { type: 'continued'; text: string | null }
    | { type: 'gameMode' | 'noGoingBack'; on: boolean; untilEnding?: true }
    | { type: 'textMode'; mode: 'box' | 'full' }
    | { type: 'illustration'; illustration: string | null }
    | { type: 'clear' }
    | { type: 'party'; members: PictureWords[]; atTop: boolean; hiddenWhileWalking: boolean }
    | { type: 'place'; name: string | null }
    | { type: 'checkParty' }
    | { type: 'frame'; character: string; picture: PictureWords | null }
    | { type: 'overlay'; character: string; picture: PictureWords | null; behind: boolean; change?: OverlayChange }
    | { type: 'foes'; members: PictureWords[] }
    /** `[foes: remove Rat A, Bat]`: the cards as named, a lettered foe's with its letter, or a decision's value naming one, `{Aim}`. */
    | { type: 'removeFoes'; foes: string[] }
    /** `[foes: add Rat]`, `[foes: add {Kind}]`: one more card, its character named, or a decision's value naming it. */
    | { type: 'addFoe'; member: PictureWords }

/** A character's picture as named, `Ash hurt`: the expression null for the `normal` one. */
export interface PictureWords {
    character: string
    expression: string | null
}

/** A preset name (`left`, or one the project added) or an exact percentage of the stage width (`35%`). */
export type PositionWord = { type: 'preset'; name: string } | { type: 'exact'; x: number }

/** Null fields are left to the project defaults. */
export interface AnimationWords {
    kind: AnimationKind | null
    durationMs: number | null
    wait: boolean
}

/** What interpreting a directive needs to know about the project. */
export interface StageVocabulary {
    /** Known characters, read whole when their name has several words: `[enter: Old Marie left]`. */
    characterNames: readonly string[]
    /** Position presets of the project. */
    positionNames: readonly string[]
}

/** A stage directive as its handler reads it. */
export interface WrittenStage {
    directive: Directive
    /** The words after the colon, joined by single spaces. */
    text: string
}

/** Reads one kind of stage directive. Null when the directive lacks what it needs. */
export type StageHandler = (written: WrittenStage, vocabulary: StageVocabulary) => StageInstruction | null

/**
 * The character a shake or a flash is aimed at, or a frame or an overlay laid on, or a foe's card, `Rat A`: one the
 * story never brings on stage nor into the party or the foes is likely misspelt. Null for other directives.
 */
export function aimedCharacterOf(instruction: StageInstruction): string | null {
    return instruction.type === 'shake' || instruction.type === 'flash' ? instruction.character
        : instruction.type === 'frame' || instruction.type === 'overlay' ? instruction.character : null
}
