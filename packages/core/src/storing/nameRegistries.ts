import { normalizeName } from '../format/names'
import type { AskedName, Environment } from '../format/storyFormat'
import type { StoryNode } from '../importer/importTypes'

/** The names the player is asked for: created by the first `[ask]`, the latest default given kept. */
export class AskedNameRegistry {
    private readonly names: AskedName[]

    constructor(existing: readonly AskedName[], private readonly environment: Environment) {
        this.names = existing.map(asked => ({ ...asked }))
    }

    ask(name: string, defaultName: string | null) {
        const existing = this.names.find(asked => normalizeName(asked.name) === normalizeName(name))

        if (existing === undefined) {
            this.names.push({ id: this.environment.createId(), name, defaultName: defaultName ?? '' })
        } else if (defaultName !== null) {
            existing.defaultName = defaultName
        }
    }

    find(name: string): AskedName {
        const asked = this.names.find(candidate => normalizeName(candidate.name) === normalizeName(name))

        if (asked === undefined) {
            throw new Error(`Unknown asked name "${name}"`)
        }
        return asked
    }

    all(): AskedName[] {
        return this.names
    }
}

/** The project's asked names with those the import's `[ask]` name. */
export function askedNamesOfImport(
    existing: readonly AskedName[],
    nodes: readonly StoryNode[],
    environment: Environment,
): AskedNameRegistry {
    const askedNames = new AskedNameRegistry(existing, environment)

    for (const node of nodes) {
        if (node.type === 'ask') {
            askedNames.ask(node.name, node.defaultName)
        }
    }
    return askedNames
}

/** Endings and memories: created by being named, found again by name ignoring case. */
export class NameRegistry {
    private readonly entries: { id: string; name: string }[]

    constructor(existing: readonly { id: string; name: string }[], private readonly environment: Environment) {
        this.entries = [...existing]
    }

    idOf(name: string): string {
        const existing = this.entries.find(entry => normalizeName(entry.name) === normalizeName(name))

        if (existing !== undefined) {
            return existing.id
        }
        const entry = { id: this.environment.createId(), name }

        this.entries.push(entry)
        return entry.id
    }

    all(): { id: string; name: string }[] {
        return this.entries
    }
}
