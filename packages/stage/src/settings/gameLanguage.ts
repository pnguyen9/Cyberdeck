import { languageNameOrCode } from '@cyberdeck/core'

/** A language of a game, by its own name, as players look for theirs. */
export interface NamedLanguage {
    code: string
    name: string
}

/** The language menu of a game's settings: its languages, and the one its next new game plays in. */
export interface GameLanguageMenu {
    languages: NamedLanguage[]
    chosen: string
}

/** The language kept for a game, when the game still has it, else `fallback`. */
export function languageKept(codes: readonly string[], kept: string | undefined, fallback: string): string {
    return kept !== undefined && codes.includes(kept) ? kept : fallback
}

/** Each language by its own name. */
export function languagesByOwnName(codes: readonly string[]): NamedLanguage[] {
    return codes.map(code => ({ code, name: languageNameOrCode(code, code) }))
}

/** The language menu of a game written in the languages `codes`. Null for a game of one language, which leaves nothing to choose. */
export function gameLanguageMenu(codes: readonly string[], chosen: string): GameLanguageMenu | null {
    return codes.length <= 1 ? null : { languages: languagesByOwnName(codes), chosen }
}
