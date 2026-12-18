import type { StoredAskCode } from './storyFormat'

/** The longest code a player may type: room for a pass code made elsewhere, base64 included. */
export const MAXIMUM_CODE_LENGTH = 64

/** The values a code's decision takes: the code typed was one of the answers, or was not. */
export const CODE_VALUES = { right: 'right', wrong: 'wrong' } as const

/** A code as compared when case, accents and spaces do not count: `Sword Fish` and `swordfish` read alike. */
function looseCode(code: string): string {
    return code.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, '').toLowerCase()
}

/**
 * Whether the code typed is one of the answers. Spaces around it never count: a code pasted from
 * elsewhere often brings one. With `exact`, case, accents and the spaces inside count.
 */
export function isRightCode(typed: string, ask: Pick<StoredAskCode, 'answers' | 'exact'>): boolean {
    const compared = (code: string) => ask.exact === true ? code.trim().normalize('NFC') : looseCode(code)
    const given = compared(typed)

    return given !== '' && ask.answers.some(answer => compared(answer) === given)
}

/**
 * A code that is right, and one that is wrong, for the given ask: what exploring the story types to
 * follow both ways. Nothing typed is never right.
 */
export function codesLeadingEachWay(ask: Pick<StoredAskCode, 'answers'>): { right: string; wrong: string } {
    return { right: ask.answers[0] ?? '', wrong: '' }
}
