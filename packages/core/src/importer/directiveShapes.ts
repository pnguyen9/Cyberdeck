import { TAG_KEYWORDS } from '../format/tags'
import { CHARACTER_HANDLERS } from './stageCharacters'

/** Directives written with nothing after them, closing at once: `[else]`, `[end]`, `[clear]`, `[check party]`. */
export const BARE_DIRECTIVE_NAMES: ReadonlySet<string> = new Set(['else', TAG_KEYWORDS.end, 'loop', 'break', 'clear', 'timeout', 'check party'])

/** Other spellings the import reads as the same directive, each with the spelling it stands for. */
export const DIRECTIVE_ALIASES: Readonly<Record<string, string>> = {
    background: 'bg',
    cg: 'illustration',
    'end if': TAG_KEYWORDS.end,
}

/** Directives the import knows only to refuse them, saying the syntax has no jumps. */
export const REFUSED_DIRECTIVE_NAMES: ReadonlySet<string> = new Set(['label', 'jump'])

/** Stage directives about a character, `[enter: Marie]`, as against the scenery and effects. */
export const CHARACTER_DIRECTIVE_NAMES: ReadonlySet<string> = new Set(Object.keys(CHARACTER_HANDLERS))
