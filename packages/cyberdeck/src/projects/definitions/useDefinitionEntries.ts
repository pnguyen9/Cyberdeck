import { describeDefinition, homeOf, type DefinitionKind, type IndexedName, type NameKind } from '@cyberdeck/core'
import { computed, type ComputedRef } from 'vue'
import type { DefinitionsDependencies, PlaceOf } from './definitionsDependencies'

/** A definition of the project listed below the text: what it declares, and where it is. */
interface DefinitionEntry {
    /** Tells entries apart: a decision and a counter may share a name. */
    key: string
    kind: DefinitionKind
    definedId: string
    /** The name as written. */
    name: string
    /** `Confession: Accept | Refuse`, `Clues (several): Letter | Key`, `Trust: starts at 2`, `Whisper: italic, small`. */
    definition: string
    /** Whether the Index is offered on its uses: not for a style. */
    hasUses: boolean
}

/** Declared in a chapter or scene, at a definition node. */
export interface LocalDefinition extends DefinitionEntry {
    documentId: string
    nodeId: string
    place: string
}

/** Declared nowhere: made by the choices that name it, a counter by its `[add]`, or a style named after a property alone. */
export interface ImplicitDefinition extends DefinitionEntry {
    /** Where it is first used, null when nothing uses it any more. */
    firstUse: { documentId: string; nodeId: string | null } | null
    /** Where it is first used, worded, or that it is used nowhere. */
    place: string
    /** A style has no declaration of its own to write. */
    canDeclare: boolean
}

/** The kinds of names declared as definitions. */
const definitionKindOf = (kind: NameKind): DefinitionKind | null =>
    kind === 'decision' || kind === 'counter' || kind === 'style' ? kind : null

/**
 * The definitions not in the text: those a chapter declares, which may move into Definitions, and
 * those made by use, which may be declared there, or removed once nothing uses them.
 */
export function useDefinitionEntries(
    dependencies: DefinitionsDependencies,
    allNames: ComputedRef<readonly IndexedName[]>,
    placeOf: ComputedRef<PlaceOf>,
) {
    const { open, project, act, messages } = dependencies

    const definitions = computed(() => allNames.value.flatMap(name => {
        const kind = definitionKindOf(name.kind)

        return kind === null ? [] : [{ name, kind }]
    }))
    const entryOf = (name: IndexedName, kind: DefinitionKind): DefinitionEntry => ({
        key: `${kind}:${name.id}`,
        kind,
        definedId: name.id,
        name: name.name,
        definition: describeDefinition(kind, name.id, project.value, dependencies.words()),
        hasUses: kind !== 'style',
    })

    const local = computed(() => definitions.value.flatMap(({ name, kind }): LocalDefinition[] => {
        const home = homeOf(name, project.value)

        return home.type === 'chapter'
            ? [{ ...entryOf(name, kind), documentId: home.documentId, nodeId: home.nodeId, place: placeOf.value(home.documentId, home.nodeId) }]
            : []
    }))
    const implicit = computed(() => definitions.value
        .filter(({ name }) => homeOf(name, project.value).type === 'implicit')
        .map(({ name, kind }): ImplicitDefinition => {
            const first = name.uses.find(entry => entry.role !== 'declared')
            const firstUse = first === undefined ? null : { documentId: first.documentId, nodeId: first.nodeId }

            return {
                ...entryOf(name, kind),
                hasUses: kind !== 'style' && firstUse !== null,
                firstUse,
                place: firstUse === null ? dependencies.usedNowhere(kind) : messages().firstIn({ place: placeOf.value(firstUse.documentId, firstUse.nodeId) }),
                canDeclare: kind !== 'style',
            }
        }))

    async function moveHere(entry: LocalDefinition) {
        await act(() => open.moveToDefinitions(entry.documentId, entry.nodeId), () => messages().movedHere({ name: entry.name }))
    }

    async function removeUnused(entry: ImplicitDefinition) {
        await act(() => open.removeUnusedDefinition(entry.kind, entry.definedId), () => messages().removedUnused({ name: entry.name }))
    }

    return { local, implicit, moveHere, removeUnused }
}
