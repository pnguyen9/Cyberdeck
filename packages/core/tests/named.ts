/** The entry with that name, as a counter or a decision of a project. Fails, listing the names there are, when none has it. */
export function named<Entry extends { name: string }>(entries: readonly Entry[], name: string): Entry {
    const entry = entries.find(candidate => candidate.name === name)

    if (entry === undefined) {
        throw new Error(`Nothing named ${name} in ${JSON.stringify(entries.map(candidate => candidate.name))}`)
    }
    return entry
}
