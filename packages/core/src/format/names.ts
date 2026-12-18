/** Names written by people are compared ignoring case and spacing: `Rooftop  ending` is `rooftop ending`. */
export function normalizeName(name: string): string {
    return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** The name of the definition with this id, or `?` when there is none: a description still reads when a tag points nowhere. */
export function nameOf(definitions: readonly { readonly id: string; readonly name: string }[] | undefined, id: string | null | undefined): string {
    return definitions?.find(definition => definition.id === id)?.name ?? '?'
}
