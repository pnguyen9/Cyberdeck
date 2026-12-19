import { normalizeName } from './names'
import type { CardRef } from './stageFormat'

/** A character as cards name it: its identifier and its name. */
interface NamedCharacter {
    readonly id: string
    readonly name: string
}

/**
 * `Rat A` as written: the name before the letter, and the letter, a capital after at least one word. Null for any
 * other name, `Bryn` or `rat a`.
 */
export function letteredName(written: string): { name: string; letter: string } | null {
    const parts = /^(.*\S)\s+([A-Z])$/.exec(written.trim())

    return parts === null ? null : { name: parts[1] ?? '', letter: parts[2] ?? '' }
}

/**
 * The card a name names among the characters: the character named so whole, else, for `Rat A`, the foe lettered A of
 * the character Rat. Undefined when neither is there.
 */
export function cardNamed(characters: readonly NamedCharacter[], written: string): CardRef | undefined {
    const named = (name: string) => characters.find(candidate => normalizeName(candidate.name) === normalizeName(name))
    const whole = named(written)
    const lettered = whole === undefined ? letteredName(written) : null
    const character = lettered === null ? undefined : named(lettered.name)

    if (whole !== undefined) {
        return { characterId: whole.id }
    }
    return character === undefined || lettered === null ? undefined : { characterId: character.id, letter: lettered.letter }
}

/** A card's name as written: its character's, and its letter after it, `Rat A`. Undefined for a character missing from the story. */
export function cardName(characters: readonly NamedCharacter[], card: CardRef): string | undefined {
    const name = characters.find(candidate => candidate.id === card.characterId)?.name

    return name === undefined || card.letter === undefined ? name : `${name} ${card.letter}`
}
