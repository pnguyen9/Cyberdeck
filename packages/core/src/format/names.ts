/** Names written by people are compared ignoring case and spacing: `Rooftop  ending` is `rooftop ending`. */
export function normalizeName(name: string): string {
    return name.trim().replace(/\s+/g, ' ').toLowerCase()
}
