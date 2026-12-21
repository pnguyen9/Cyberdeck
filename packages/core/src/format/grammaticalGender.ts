import { isOneOf } from '../shared/isOneOf'

/**
 * The grammatical genders a language may give a decision's value or a character, in the order an agreement lists its
 * forms: `{Aim: ébloui | éblouie}` reads `ébloui` for a masculine value, `éblouie` for a feminine one.
 */
export const GENDERS = ['masculine', 'feminine', 'neuter'] as const

export type Gender = typeof GENDERS[number]

/** A decision's value or a character, which a language may give a grammatical gender. */
export interface Gendered {
    /**
     * The grammatical gender in each language, by language code, as each language's text writes it: `Moth as la teigne
     * (feminine)`, `[character: Bryn (feminine)]`. A line agrees with it, `{Foe: ébloui | éblouie}`. Since 3.15.
     */
    gender?: Record<string, Gender>
}

/** A gender mark ending words players read, `la teigne (feminine)`. */
const GENDER_MARK = /\s*\(\s*(\p{L}+)\s*\)$/u

/** A word in parentheses a writer likely meant as a gender mark: `(feminin)`, `(féminin)`, `(masc)`. */
const LIKE_A_GENDER = /^(?:f[eé]m|masc|neut)/iu

/**
 * Words players read, as written, with the gender mark ending them taken off: `la teigne (feminine)` → `la teigne`,
 * feminine. Words ending in another word in parentheses are kept whole; when that word looks like a gender misspelt,
 * `(féminin)`, it is given as `misspelt`, for the import to report.
 */
export function readGenderMark(written: string): { words: string; gender?: Gender; misspelt?: string } {
    const mark = GENDER_MARK.exec(written)
    const word = mark?.[1]?.toLowerCase() ?? ''

    if (mark === null || !isOneOf(GENDERS, word)) {
        return mark !== null && LIKE_A_GENDER.test(word) ? { words: written, misspelt: mark[1] ?? '' } : { words: written }
    }
    return { words: written.slice(0, mark.index).trim(), gender: word }
}

/** `{Aim: ébloui | éblouie}`: the name whose value the words agree with, and their forms in the order of `GENDERS`. */
export interface Agreement {
    name: string
    forms: string[]
}

/**
 * What a `{…}` holds read as an agreement, `Aim: ébloui | éblouie`: a name, a colon, then forms parted by `|`. Null for
 * anything else, a name alone included.
 */
export function readAgreement(written: string): Agreement | null {
    const colon = written.indexOf(':')

    if (colon === -1 || !written.includes('|', colon)) {
        return null
    }
    return { name: written.slice(0, colon).trim(), forms: written.slice(colon + 1).split('|').map(form => form.trim()) }
}

/** The name a `{…}` shows, `Aim` for `{Aim}` and `{Aim: ébloui | éblouie}` alike, spaces around it left out. */
export function placeholderName(written: string): string {
    return readAgreement(written)?.name ?? written.trim()
}

/** The form agreeing with a gender: the gender's own when written, else the first, which words of no gender take too. */
export function agreeingForm(forms: readonly string[], gender: Gender | undefined): string {
    const own = gender === undefined ? undefined : forms[GENDERS.indexOf(gender)]

    return own ?? forms[0] ?? ''
}

/** The gender several values share, or none when they have none or differ: their agreement then takes its first form. */
export function sharedGender(genders: readonly (Gender | undefined)[]): Gender | undefined {
    const [first] = genders

    return genders.every(gender => gender === first) ? first : undefined
}
