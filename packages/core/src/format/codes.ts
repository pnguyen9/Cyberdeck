import type { StoredAskCode } from './storyFormat'

/** The longest code a player may type, in characters: room for a pass code made elsewhere, base64 included. */
export const MAXIMUM_CODE_LENGTH = 64

/**
 * How long a code field may grow, in the units a browser counts (a character outside the basic
 * plane takes two): any code of the longest length fits, with spaces around it, which a pasted code
 * often brings and which never count.
 */
export const CODE_FIELD_LENGTH = MAXIMUM_CODE_LENGTH * 2 + 16

/** The values a code's decision takes: the code typed was one of the answers, or was not. */
export const CODE_VALUES = { right: 'right', wrong: 'wrong' } as const

/** The same values as a list: what a code offers its decision. */
export const CODE_VALUE_NAMES: readonly string[] = Object.values(CODE_VALUES)

/** Letters and marks a keyboard writes several ways, each written the one way the answers are compared in. */
const TYPOGRAPHY: readonly (readonly [RegExp, string])[] = [
    [/[’‘ʼ‛′`´]/gu, '\''],
    [/[“”„«»″]/gu, '"'],
    [/[‐‑‒–—―]/gu, '-'],
    [/œ/gu, 'oe'],
    [/æ/gu, 'ae'],
    [/ß/gu, 'ss'],
]

/**
 * A code as compared when case, accents, spaces and typography do not count: `Sword Fish` and
 * `swordfish` read alike, and so do `l’Écho` and `l'echo`, or `cœur` and `coeur`.
 */
function looseCode(code: string): string {
    const plain = code.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, '').toLowerCase()

    return TYPOGRAPHY.reduce((folded, [written, compared]) => folded.replace(written, compared), plain)
}

/** How many characters a code holds once the spaces around it are left out: what the 64 at most counts. */
export function codeLength(code: string): number {
    return Array.from(code.trim()).length
}

/**
 * Whether the code typed is one of the answers. Spaces around it never count: a code pasted from
 * elsewhere often brings one. With `exact`, case, accents, typography and the spaces inside count.
 * An empty code is always wrong.
 */
export function isRightCode(typed: string, ask: Pick<StoredAskCode, 'answers' | 'exact'>): boolean {
    const compared = (code: string) => ask.exact === true ? code.trim().normalize('NFC') : looseCode(code)
    const given = compared(typed)

    return given !== '' && ask.answers.some(answer => compared(answer) === given)
}

/**
 * A code that is right, and one that is wrong, for the given ask: what exploring the story types to
 * follow both ways. An empty code is always wrong.
 */
export function codesLeadingEachWay(ask: Pick<StoredAskCode, 'answers'>): { right: string; wrong: string } {
    return { right: ask.answers[0] ?? '', wrong: '' }
}
