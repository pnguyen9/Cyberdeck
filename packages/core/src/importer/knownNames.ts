import type { StatsNamed } from '../format/foeCounters'
/**
 * A decision, counter or style the project has.
 * - Declared somewhere else, it cannot be declared again. `declaredIn` names where.
 * - Declared in the project's definitions or in the text replaced, `declaredIn` is null. A
 *   declaration then gives it its new values, which must keep those still used elsewhere
 *   (`usedValues`).
 * - An implicit one was made by choices. Later choices add values to it.
 */
export interface KnownDefinition {
    name: string
    declaredIn?: string | null
    implicit?: boolean
    /** A counter's decimals, when it counts with some. */
    decimals?: number
    /** A counter the clock gives: the story may test it, not change it. */
    clock?: boolean
}

export interface KnownDecision extends KnownDefinition {
    values: string[]
    usedValues?: string[]
}

/** Names the project already has, which an import may use without declaring them. */
export interface KnownNames {
    decisions: KnownDecision[]
    counters?: KnownDefinition[]
    /** Names the player gives, which `{Name}` shows. */
    askedNames?: string[]
    /** The project's lists. */
    lists?: string[]
    endings?: string[]
    memories?: string[]
    /** The project's styles. A name alone means the style is declared elsewhere. */
    styles?: (string | KnownDefinition)[]
    /** Classes of the project's CSS: each is a style the text may use without declaring it. */
    styleClasses?: string[]
    /** The project's scenes, with the scenes each one plays: a scene playing itself, even through others, never ends. */
    scenes?: { name: string; plays: string[] }[]
    /** The project's dungeons: the letters each map is drawn with, and those a `[walk … from X]` starts on. */
    dungeons?: KnownDungeon[]
    /** The values the project's scenes stop walks with, `[stop walking: Fled]`, which every dungeon's decision may take. */
    stopWalkingValues?: string[]
    /** The project's stats of foes, `[stats: Rat has HP 12]`, by the characters' names: their cards' counters, `HP of Rat A`. */
    foeStats?: StatsNamed[]
}

export interface KnownDungeon {
    name: string
    letters: string[]
    startLetters: string[]
    /** The map as drawn, and the letters of its doors: where `[place party]` may put the party. */
    rows: string[]
    doorLetters: string[]
}
