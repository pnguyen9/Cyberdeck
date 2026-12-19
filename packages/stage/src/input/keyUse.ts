/** The keys that press a focused button; a choice on cards and a street take them as a press of their own too. */
export const BUTTON_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter', 'Space'])

/** The keys that go into the building faced on a street. Space, which moves on through the lines before, never does. */
export const ENTERING_KEYS: ReadonlySet<string> = new Set(['Enter', 'NumpadEnter'])

/**
 * What a key did: nothing (`unused`); something, its default cancelled (`used`); something the page
 * around must not also do, its default cancelled and its spreading stopped (`kept`); or something the
 * focused element does by default, such as a field typing or a panel scrolling, which the page around
 * must not also do: its spreading stopped, its default left to happen (`contained`).
 */
export type KeyUse = 'unused' | 'used' | 'kept' | 'contained'

/** Does to a key's event what its use asks: its default cancelled once used or kept, its spreading stopped once kept or contained. */
export function applyKeyUse(event: Pick<Event, 'preventDefault' | 'stopPropagation'>, use: KeyUse): void {
    if (use === 'used' || use === 'kept') {
        event.preventDefault()
    }

    if (use === 'kept' || use === 'contained') {
        event.stopPropagation()
    }
}
