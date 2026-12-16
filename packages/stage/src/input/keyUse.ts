/**
 * What a key did: nothing (`unused`); something, its default cancelled (`used`); or something the
 * page around must not also do, its default cancelled and its spreading stopped (`kept`).
 */
export type KeyUse = 'unused' | 'used' | 'kept'

/** Does to a key's event what its use asks: its default cancelled once used, its spreading stopped once kept. */
export function applyKeyUse(event: Pick<Event, 'preventDefault' | 'stopPropagation'>, use: KeyUse): void {
    if (use !== 'unused') {
        event.preventDefault()
    }

    if (use === 'kept') {
        event.stopPropagation()
    }
}
