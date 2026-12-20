import { normalizeName } from './names'

/** An entry a save names: a counter, a decision or its value, a name asked for, a list. */
interface Renamable {
    name: string
    formerNames?: string[]
}

/**
 * The entry named so, ignoring case: by its name, else by a name it had before, so that a save made before a
 * renaming still finds it. An entry bearing the name now wins over one that bore it once.
 */
export function entryNamed<Entry extends Renamable>(entries: readonly Entry[], name: string): Entry | undefined {
    const wanted = normalizeName(name)

    return entries.find(entry => normalizeName(entry.name) === wanted)
        ?? entries.find(entry => (entry.formerNames ?? []).some(former => normalizeName(former) === wanted))
}

/**
 * The entry, renamed from `previous`, keeping the names `previous` had: its own and its former ones, oldest first, without
 * the one it bears now.
 */
export function withFormerNamesOf<Entry extends Renamable>(entry: Entry, previous: Renamable): Entry {
    const names = [...previous.formerNames ?? [], previous.name, ...entry.formerNames ?? []]
    const kept = names.filter((name, index) => normalizeName(name) !== normalizeName(entry.name)
        && names.findIndex(other => normalizeName(other) === normalizeName(name)) === index)

    return kept.length === 0 ? entry : { ...entry, formerNames: kept }
}
