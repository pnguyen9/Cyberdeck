import { normalizeName } from '../format/names'
import type { Environment, StoryList } from '../format/storyFormat'
import type { ImportResult } from '../importer/importTypes'

/** The project's lists plus those the import declares, looked up by name ignoring case. */
export class ListRegistry {
    private readonly lists: StoryList[]

    constructor(existing: readonly StoryList[], private readonly environment: Environment) {
        this.lists = [...existing]
    }

    /** A declaration: makes the list, or gives one declared again what it starts with, keeping its identifier and former names. */
    declare(name: string, initial: string[]) {
        const existing = this.get(name)
        const list: StoryList = {
            id: existing?.id ?? this.environment.createId(),
            name,
            initial,
            ...(existing?.formerNames === undefined ? {} : { formerNames: existing.formerNames }),
        }

        if (existing === undefined) {
            this.lists.push(list)
        } else {
            this.lists[this.lists.indexOf(existing)] = list
        }
    }

    get(name: string): StoryList | undefined {
        return this.lists.find(candidate => normalizeName(candidate.name) === normalizeName(name))
    }

    find(name: string): StoryList {
        const list = this.get(name)

        if (list === undefined) {
            throw new Error(`Unknown list "${name}": check the import with checkReferences before storing it`)
        }
        return list
    }

    names(): string[] {
        return this.lists.map(list => list.name)
    }

    all(): StoryList[] {
        return this.lists
    }
}

/** The project's lists with those the import declares. */
export function listsOfImport(
    existing: readonly StoryList[],
    declarations: ImportResult['lists'],
    environment: Environment,
): ListRegistry {
    const lists = new ListRegistry(existing, environment)

    for (const declaration of declarations ?? []) {
        lists.declare(declaration.name, declaration.items)
    }
    return lists
}
