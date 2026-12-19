import { omit } from '../shared/omit'

/**
 * What players may see of what they hold, in the window of what they collected. Since 2.0.
 * Decisions and counters are listed by identifier, shown always or once the profile has reached an
 * ending. Since 3.7, counters may also be shown while they are not zero. Only projects that have
 * such counters keep that list. The endings reached may be shown too. Nothing is shown unless the
 * author says so.
 */
export interface ShownToPlayers {
    always: string[]
    afterAnEnding: string[]
    whileNotZero?: string[]
    /**
     * `[shown: MikaBond as Bond with Mika]`: the words players read for a decision or a counter in the Journal, by its
     * identifier, then by language code, as each language's text writes them. Absent, they read its name. Since 3.13.
     */
    names?: Record<string, Record<string, string>>
    endings: EndingsShownWhen | null
}

/** When a decision or a counter is shown: always, once an ending is reached, or while it is not zero, which only a counter can be. */
export type ShownWhen = 'always' | 'afterAnEnding' | 'whileNotZero'
/** When the endings reached are shown: always, or once there is one. */
export type EndingsShownWhen = 'always' | 'afterAnEnding'

export const NOTHING_SHOWN: ShownToPlayers = { always: [], afterAnEnding: [], endings: null }

/** The counters shown while they are not zero, none in a project from before 3.7. */
export function shownWhileNotZero(shown: ShownToPlayers): readonly string[] {
    return shown.whileNotZero ?? []
}

/** What players may see, with a decision or a counter moved to `when`: never (null), always, after an ending, or while not zero. */
export function withShown(shown: ShownToPlayers, id: string, when: ShownWhen | null): ShownToPlayers {
    const always = shown.always.filter(candidate => candidate !== id)
    const afterAnEnding = shown.afterAnEnding.filter(candidate => candidate !== id)
    const others = shownWhileNotZero(shown).filter(candidate => candidate !== id)
    const whileNotZero = when === 'whileNotZero' ? [...others, id] : others
    const rest = omit(shown, 'whileNotZero')

    return {
        ...rest,
        always: when === 'always' ? [...always, id] : always,
        afterAnEnding: when === 'afterAnEnding' ? [...afterAnEnding, id] : afterAnEnding,
        ...(whileNotZero.length === 0 ? {} : { whileNotZero }),
    }
}

/** In `[shown: …]`, the name that means the endings reached rather than a decision or a counter. */
export const ENDINGS_REACHED = 'endings reached'
