import {
    dungeonsOf,
    homeOf,
    markPhrases,
    indexNames,
    nameWarnings,
    normalizeName,
    placeDescriber,
    shownWhen,
    storyFlow,
    writtenAmount,
    type IndexedName,
    type NameKind,
    type RenamedEntry,
    type StoryWords,
} from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { computed, nextTick, readonly, ref } from 'vue'
import type { EditorNavigation } from './session/editorNavigation'
import { describeUse, summariseUses, usesByGroup, warningMessage } from './session/nameUses'
import { useFoldedSections } from './foldedSections'
import { foeStatsSection } from './foeStatsSection'
import { isSameEntry, useEntryRenaming } from './useEntryRenaming'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'

/** What the Index asks of the screen: bringing a name's entry into view, once it is drawn, and the keyboard into the field renaming one. */
export interface IndexScreen {
    revealName: (key: string) => void
    focusRenameField: () => void
}

/** Makes the Index's screen over the entries of its names, known by their keys, and the field renaming one, while it is drawn. */
export type IndexScreenFactory = (nameEntry: (key: string) => HTMLElement | undefined, renameField: () => HTMLInputElement | undefined) => IndexScreen

export interface IndexTabDependencies
    extends Pick<ProjectModel, 'open' | 'project' | 'chapters' | 'scenes' | 'documents' | 'act'>,
    Pick<EditorNavigation, 'openStoryboard' | 'takeIndexFocus'> {
    locale: () => Locale
    messages: () => Messages['index']
    common: () => Pick<Messages['common'], 'usedNowhere'>
    words: () => StoryWords
    screen: IndexScreen
}

type NameRef = Pick<IndexedName, 'kind' | 'id'>

/** The key a name's entry is known by, on the screen and among those open. */
const nameKeyOf = (name: NameRef) => `${name.kind}:${name.id}`

const LISTED: { kind: NameKind; title: 'decisions' | 'counters' | 'memories' | 'dungeons' }[] = [
    { kind: 'decision', title: 'decisions' },
    { kind: 'counter', title: 'counters' },
    { kind: 'memory', title: 'memories' },
    { kind: 'dungeon', title: 'dungeons' },
]
const LISTED_KINDS = LISTED.map(section => section.kind)
/** The names the Index lists, each with its places: the others lead to the storyboard. */
const isListed = (kind: NameKind) => LISTED_KINDS.includes(kind)
/** Decisions and counters are declared somewhere, or made by use. */
const isDeclarable = (kind: NameKind) => kind === 'decision' || kind === 'counter'

/** Shown to players in their journal, or not: a `[shown]` line of the definitions, written for the author. */
const endingsShownChoice = (choice: string) => choice === 'always' || choice === 'afterAnEnding' ? choice : null
/** Only a counter can be shown while it is not zero: a decision is shown only while it holds something anyway. */
const shownChoice = (choice: string) => choice === 'whileNotZero' ? choice : endingsShownChoice(choice)

/** Whether a warning's name leads somewhere: a decision, counter or memory here, a scene, an ending or a style to a card of its. */
const leadsSomewhere = (name: IndexedName) => isListed(name.kind) || name.kind === 'scene' || name.uses.some(entry => entry.nodeId !== null)

/**
 * Every decision, counter, memory and dungeon of the project with every place it is used, the stats of foes giving
 * their cards' counters, and above them, what looks forgotten across the whole story: a condition that never holds, an
 * ending nobody reaches.
 */
export function useIndexTab(dependencies: IndexTabDependencies) {
    const { open, project, chapters, scenes, documents, act, openStoryboard, takeIndexFocus, locale, messages, common, words, screen } = dependencies

    const index = computed(() => indexNames(project.value, documents.value))
    const entryRenaming = useEntryRenaming({ open, project, documents, act, locale, messages, focusRenameField: () => { screen.focusRenameField() } })
    const { renaming } = entryRenaming
    const isRenaming = (entry: RenamedEntry | null) => entry !== null && renaming.value !== null && isSameEntry(renaming.value.entry, entry)
    const placeOf = computed(() => placeDescriber(documents.value, project.value, words()))

    /** What changes how the story plays first, then what is only unused. */
    const warnings = computed(() => nameWarnings(index.value, project.value, storyFlow(chapters.value, scenes.value))
        .sort((first, second) => Number(first.severity === 'notice') - Number(second.severity === 'notice'))
        .map(warning => ({
            key: `${warning.code}:${nameKeyOf(warning.name)}:${warning.valueName ?? ''}`,
            severity: warning.severity,
            kindLabel: messages().kindLabels[warning.name.kind],
            name: warning.name,
            leadsSomewhere: leadsSomewhere(warning.name),
            text: warningMessage(warning, locale()),
        })))

    const filter = ref('')
    /** Names shown open. A name the author came for opens on arrival. */
    const openKeys = ref(new Set<string>())
    const listedKinds = computed(() => LISTED_KINDS)
    const { kindShown, showKind, isShown, isOpen, toggleSection } = useFoldedSections(listedKinds)
    /** Sections opened by the author. A search, or a name to show, opens the sections it concerns. */
    const isSectionOpen = (kind: NameKind) => isOpen(kind) || filter.value.trim() !== ''
    const filterKinds = computed(() => LISTED.map(section => ({ kind: section.kind, label: messages()[section.title] })))
    const isFoeStatsOpen = ref(false)
    /** The stats of foes, beside every kind of name: no kind of its own to show alone. */
    const foeStats = computed(() => {
        const section = kindShown.value === 'all' ? foeStatsSection(project.value, filter.value, messages(), locale()) : null

        return section === null ? null : { ...section, isOpen: isFoeStatsOpen.value || filter.value.trim() !== '' }
    })
    const valuesByDecision = computed(() => new Map(project.value.decisions.map(decision => [decision.id, decision.values])))
    const endingsShown = computed(() => project.value.shown.endings ?? 'never')

    function homeText(name: IndexedName): string {
        const home = homeOf(name, project.value)

        switch (home.type) {
            case 'chapter':
                return messages().declaredIn({ place: placeOf.value(home.documentId, home.nodeId), kind: name.kind })
            case 'definitions':
                return messages().declaredInDefinitions({ kind: name.kind })
            case 'implicit':
                return name.kind === 'counter' ? messages().madeByAdd : isDungeonsDecision(name) ? messages().madeByDungeon : messages().madeByChoices
        }
    }

    const isDungeonsDecision = (name: IndexedName) => dungeonsOf(project.value).some(dungeon => dungeon.decisionId === name.id)

    /** A dungeon's marks, each by its letter with what its sentence says: `R`, `play Rats in the wax, once`. */
    function marksOf(name: IndexedName): { letter: string; text: string }[] {
        const dungeon = name.kind === 'dungeon' ? dungeonsOf(project.value).find(candidate => candidate.id === name.id) : undefined

        if (dungeon === undefined) {
            return []
        }
        return dungeon.marks.map(mark => ({ letter: mark.letter, text: markPhrases(mark, dungeon, project.value, documents.value).join(', ') }))
    }

    /** A counter's first number, or a decision's values, each renamable with what renames it. */
    function valuesOf(name: IndexedName): { key: string; name: string; entry: RenamedEntry | null; isRenaming: boolean }[] {
        if (name.kind === 'counter') {
            const counter = project.value.counters.find(candidate => candidate.id === name.id)

            const startsAt = messages().startsAt({ amount: writtenAmount(counter?.initial ?? 0, counter ?? {}) })

            return counter === undefined ? [] : [{ key: 'starts', name: startsAt, entry: null, isRenaming: false }]
        }
        return name.kind !== 'decision' ? [] : (valuesByDecision.value.get(name.id) ?? []).map(value => {
            const entry: RenamedEntry = { kind: 'value', decisionId: name.id, id: value.id }

            return { key: value.id, name: value.name, entry, isRenaming: isRenaming(entry) }
        })
    }

    /**
     * What renames a decision or a counter. Not the clock's counters, which the player's clock names, nor a dungeon's
     * decision, named like its dungeon.
     */
    function renamableOf(name: IndexedName): RenamedEntry | null {
        const isClock = name.kind === 'counter' && project.value.counters.find(counter => counter.id === name.id)?.clock !== undefined

        return (name.kind === 'decision' && !isDungeonsDecision(name)) || (name.kind === 'counter' && !isClock)
            ? { kind: name.kind, id: name.id }
            : null
    }

    /**
     * What an open name shows: its values or a dungeon's marks, when it is shown to players, and its places grouped by what
     * they do with it.
     */
    function detailsOf(name: IndexedName) {
        const values = valuesOf(name)
        const renamable = renamableOf(name)

        return {
            values,
            renamable,
            /** The field renaming it or one of its values stands in its entry. */
            isRenamingHere: isRenaming(renamable) || values.some(value => value.isRenaming),
            ...usesOf(name),
        }
    }

    /** What an open name shows of how it is used: a dungeon's marks, when it is shown to players, its places. */
    const usesOf = (name: IndexedName) => ({
        marks: marksOf(name),
        isDeclarable: isDeclarable(name.kind),
        shown: shownWhen(project.value, name.id) ?? 'never',
        useGroups: usesByGroup(name).map(group => ({
            group: group.group,
            heading: `${messages().useWord[group.group]({ kind: name.kind })} · ${String(group.uses.length)}`,
            uses: group.uses.map(entry => ({
                documentId: entry.documentId,
                nodeId: entry.nodeId,
                placeText: placeOf.value(entry.documentId, entry.nodeId),
                roleText: describeUse(entry, project.value, name, locale()),
            })),
        })),
    })

    const isMultiple = (name: IndexedName) =>
        name.kind === 'decision' && project.value.decisions.find(decision => decision.id === name.id)?.multiple === true

    /** A name as its entry shows it, with the value it was found by, and its details while it is open. */
    function entryOf(name: IndexedName, matchedValue: string | null) {
        const key = nameKeyOf(name)
        const isNameOpen = openKeys.value.has(key)

        return {
            name,
            key,
            // Each note follows the name on its line, after a space.
            matchedText: matchedValue === null ? null : ` · ${messages().byValue({ value: matchedValue })}`,
            severalText: isMultiple(name) ? ` ${messages().several}` : null,
            homeText: isDeclarable(name.kind) ? homeText(name) : messages().placeCount({ count: name.uses.length }),
            summaryText: summariseUses(name, name.uses, project.value, locale()) || common().usedNowhere({ kind: name.kind }),
            isOpen: isNameOpen,
            details: isNameOpen ? detailsOf(name) : null,
        }
    }

    /** The sections shown, each with its names the search finds, and the value it found a decision by. */
    const sections = computed(() => {
        const wanted = normalizeName(filter.value)

        return LISTED.filter(section => isShown(section.kind)).map(section => {
            const names = index.value.filter(name => name.kind === section.kind).flatMap(name => {
                const isFoundByName = wanted === '' || normalizeName(name.name).includes(wanted)
                const matchedValue =
                    isFoundByName || name.kind !== 'decision'
                        ? null
                        : (valuesByDecision.value.get(name.id)?.find(value => normalizeName(value.name).includes(wanted))?.name ?? null)

                return isFoundByName || matchedValue !== null ? [entryOf(name, matchedValue)] : []
            })

            return {
                kind: section.kind,
                title: messages()[section.title],
                isOpen: isSectionOpen(section.kind),
                names,
                emptyText: names.length > 0 ? null
                    : filter.value === '' ? messages().noneYet({ kind: section.kind }) : messages().noneOfThatName({ kind: section.kind }),
            }
        })
    })

    function find(text: string) {
        filter.value = text
    }

    function toggle(name: NameRef) {
        const keys = new Set(openKeys.value)

        if (!keys.delete(nameKeyOf(name))) {
            keys.add(nameKeyOf(name))
        }
        openKeys.value = keys
    }

    /** Opens a name and brings it into view: from a warning, or from the storyboard's "In this view". */
    function show(name: NameRef) {
        if (!isListed(name.kind)) {
            return
        }

        filter.value = ''
        showKind('all')
        toggleSection(name.kind, true)
        openKeys.value = new Set([...openKeys.value, nameKeyOf(name)])
        void nextTick(() => {
            screen.revealName(nameKeyOf(name))
        })
    }

    /** Opens the name the Index was asked to show, once it is on the screen. */
    function showAskedName() {
        const asked = takeIndexFocus()

        if (asked !== null) {
            show(asked)
        }
    }

    /** Where a warning about an ending, a style or a scene leads: the place it is reached, used or declared. */
    function showWhere(name: IndexedName) {
        if (isListed(name.kind)) {
            show(name)
            return
        }

        const place = name.uses.find(entry => entry.nodeId !== null) ?? null

        if (name.kind === 'scene') {
            openStoryboard(name.id)
        } else if (place !== null && place.nodeId !== null) {
            openStoryboard(place.documentId, place.nodeId)
        }
    }

    /** Shows a place a name is used in the storyboard: its card, or its chapter. */
    function openPlace(place: { documentId: string; nodeId: string | null }) {
        if (place.nodeId === null) {
            openStoryboard(place.documentId)
        } else {
            openStoryboard(place.documentId, place.nodeId)
        }
    }

    function toggleFoeStats(isOpen: boolean) {
        isFoeStatsOpen.value = isOpen
    }

    function setShown(id: string, choice: string) {
        return act(() => open.setShown(id, shownChoice(choice)))
    }

    function setShownEndings(choice: string) {
        return act(() => open.setShownEndings(endingsShownChoice(choice)))
    }

    return {
        warnings,
        filter: readonly(filter),
        filterKinds,
        kindShown,
        showKind,
        toggleSection,
        sections,
        foeStats,
        toggleFoeStats,
        endingsShown,
        find,
        toggle,
        showAskedName,
        showWhere,
        openPlace,
        setShown,
        setShownEndings,
        ...entryRenaming,
    }
}
