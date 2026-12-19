import {
    dungeonSquare,
    readTypedNumber,
    squarePlaceText,
    valuesReader,
    type AskedName,
    type Counter,
    type Decision,
    type HeldChange,
    type PlayableStory,
    type PlayerSnapshot,
    type WalkFacing,
} from '@cyberdeck/core'
import { computed, ref, type ComputedRef } from 'vue'
import { scrollingKeyUse } from '../app/useDialogFocus'
import type { Messages } from '../i18n/messages'
import type { KeyUse } from '../input/keyUse'

export interface StatePanelDependencies {
    story: () => PlayableStory
    snapshot: () => PlayerSnapshot
    memoryIds: () => readonly string[]
    endingIds: () => readonly string[]
    change: (change: HeldChange) => void
    close: () => void
    messages: () => Pick<Messages['player'], 'stateNone' | 'stateNotGiven' | 'stateNotGivenDefault'>
    /** The memories kept, or the endings seen, listed as the player's language lists names. */
    list: (names: readonly string[]) => string
}

/** A value as the panel writes it: `isNone` while nothing is held, which the words then say. */
export interface ShownValue {
    shown: string
    isNone: boolean
}

/** A decision's values as shown, with what changing them by hand needs: the values held, the one a list shows. */
export interface DecisionRow extends ShownValue {
    decision: Decision
    valueIds: readonly string[]
    chosenValueId: string
}

export interface CounterRow {
    counter: Counter
    shown: string
    /** A counter typed into by hand: a clock's counter only shows. */
    isTyped: boolean
    /** Its number typed could not be read, until it can. */
    isRefused: boolean
}

export interface NameRow extends ShownValue {
    asked: AskedName
    given: string
}

/** Where the party stands during a walk, as the panel shows it and the author may change it. */
export interface WalkRow {
    dungeonName: string
    /** The square as authors write it, `4,2`. */
    square: string
    facing: WalkFacing
    /** The square typed is not a floor square of the dungeon, until one is. */
    isRefused: boolean
}

/** A square typed as authors write it, `4,2`. */
const TYPED_SQUARE = /^\s*(\d+)\s*,\s*(\d+)\s*$/

/** A key pressed in the panel: `isInField` while one of its fields has the focus. */
export interface StatePanelKeyPress {
    code: string
    isInField: boolean
}

/** A memory or an ending, with whether the profile holds it. */
export interface HeldEntry {
    id: string
    name: string
    isHeld: boolean
}

export interface StatePanel {
    decisionRows: ComputedRef<DecisionRow[]>
    counterRows: ComputedRef<CounterRow[]>
    nameRows: ComputedRef<NameRow[]>
    memoryEntries: ComputedRef<HeldEntry[]>
    endingEntries: ComputedRef<HeldEntry[]>
    /** Where the party stands, during a walk. Null at any other stop. */
    walkRow: ComputedRef<WalkRow | null>
    /** The memories held, as one list. */
    memoriesHeld: ComputedRef<ShownValue>
    /** The endings seen, as one list. */
    endingsSeen: ComputedRef<ShownValue>
    /** A number typed for a counter, changed once it reads as one. */
    changeCounter: (counter: Counter, typed: string) => void
    /** A decision holding one value at most, set from its list: the empty entry holds nothing. */
    chooseValue: (decision: Decision, valueId: string) => void
    /** A value of a decision holding several, held or let go of. */
    toggleValue: (row: DecisionRow, valueId: string, isHeld: boolean) => void
    /** A name typed for a name asked. */
    changeName: (asked: AskedName, name: string) => void
    /** A square typed for the party, which moves there once it is a floor square of the dungeon. */
    placeParty: (typed: string) => void
    /** A way picked for the party to face. */
    turnParty: (facing: WalkFacing) => void
    /** A memory held or let go of. */
    toggleMemory: (memoryId: string, isHeld: boolean) => void
    /** An ending marked as seen or not. */
    toggleEnding: (endingId: string, isHeld: boolean) => void
    /**
     * The story goes on beside the panel, and its keys work while the panel has the focus. Escape
     * closes the panel. The keys that scroll it or change one of its fields stay the panel's.
     */
    pressKey: (press: StatePanelKeyPress) => KeyUse
}

/**
 * What the story holds on the page shown, for an author testing it: each decision's values, each
 * counter's number, the names given, what the profile remembers and the endings it has seen, as the
 * panel writes them, and the changes made there by hand.
 */
export function useStatePanel(dependencies: StatePanelDependencies): StatePanel {
    const { story, snapshot, messages } = dependencies

    /** Decisions and counters as `{…}` shows them in the text. Names only once the player gave them. */
    const readValues = computed(() => valuesReader(story().project))
    const valueOf = computed(() => readValues.value(snapshot()))
    /** Counters whose number typed could not be read, until it can. */
    const refusedCounters = ref<ReadonlySet<string>>(new Set())
    /** The square typed for the party could not be stood on, until one can. */
    const isSquareRefused = ref(false)
    const walking = computed(() => {
        const { step, dungeons } = snapshot()
        const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

        return step.type === 'walk' && party !== undefined ? { dungeon: step.dungeon, party } : null
    })

    function heldEntries(entries: readonly { id: string; name: string }[], heldIds: readonly string[]): HeldEntry[] {
        return entries.map(entry => ({ id: entry.id, name: entry.name, isHeld: heldIds.includes(entry.id) }))
    }

    function listOfHeld(entries: readonly HeldEntry[]): ShownValue {
        const names = entries.filter(entry => entry.isHeld).map(entry => entry.name)

        return { shown: names.length === 0 ? messages().stateNone : dependencies.list(names), isNone: names.length === 0 }
    }

    function notGiven(defaultName: string): string {
        return defaultName === '' ? messages().stateNotGiven : messages().stateNotGivenDefault({ defaultName })
    }

    const memoryEntries = computed(() => heldEntries(story().project.memories, dependencies.memoryIds()))
    const endingEntries = computed(() => heldEntries(story().project.endings, dependencies.endingIds()))

    function changeCounter(counter: Counter, typed: string) {
        const read = readTypedNumber(typed, counter, null, null)
        const refused = new Set(refusedCounters.value)

        if ('units' in read) {
            refused.delete(counter.id)
            dependencies.change({ type: 'counter', counterId: counter.id, units: read.units })
        } else {
            refused.add(counter.id)
        }
        refusedCounters.value = refused
    }

    function placeParty(typed: string) {
        const shown = walking.value
        const written = TYPED_SQUARE.exec(typed)
        const square = written === null ? null : { column: Number(written[1]), row: Number(written[2]) }
        const isFloor = shown !== null && square !== null && dungeonSquare(shown.dungeon, square).kind === 'floor'

        isSquareRefused.value = !isFloor

        if (isFloor) {
            dependencies.change({ type: 'party', square })
        }
    }

    function pressKey(press: StatePanelKeyPress): KeyUse {
        if (press.code === 'Escape') {
            dependencies.close()
            return 'kept'
        }
        return press.isInField ? 'contained' : scrollingKeyUse(press.code)
    }

    return {
        decisionRows: computed(() => story().project.decisions.map(decision => {
            const shown = valueOf.value(decision.name) ?? ''
            const held = snapshot().decisions
            const valueIds = Object.hasOwn(held, decision.id) ? held[decision.id] ?? [] : []

            return { decision, shown: shown === '' ? messages().stateNone : shown, isNone: shown === '', valueIds, chosenValueId: valueIds[0] ?? '' }
        })),
        counterRows: computed(() => story().project.counters.map(counter => ({
            counter,
            shown: valueOf.value(counter.name) ?? '',
            isTyped: counter.clock === undefined,
            isRefused: refusedCounters.value.has(counter.id),
        }))),
        nameRows: computed(() => story().project.askedNames.map(asked => {
            const names = snapshot().names
            const given = Object.hasOwn(names, asked.id) ? names[asked.id] ?? '' : ''

            return { asked, given, shown: given === '' ? notGiven(asked.defaultName) : given, isNone: given === '' }
        })),
        memoryEntries,
        endingEntries,
        walkRow: computed(() => {
            const shown = walking.value

            return shown === null
                ? null
                : { dungeonName: shown.dungeon.name, square: squarePlaceText(shown.party.square), facing: shown.party.facing, isRefused: isSquareRefused.value }
        }),
        memoriesHeld: computed(() => listOfHeld(memoryEntries.value)),
        endingsSeen: computed(() => listOfHeld(endingEntries.value)),
        changeCounter,
        chooseValue: (decision, valueId) => {
            dependencies.change({ type: 'decision', decisionId: decision.id, valueIds: valueId === '' ? [] : [valueId] })
        },
        toggleValue: (row, valueId, isHeld) => {
            dependencies.change({
                type: 'decision',
                decisionId: row.decision.id,
                valueIds: isHeld ? [...row.valueIds, valueId] : row.valueIds.filter(heldId => heldId !== valueId),
            })
        },
        changeName: (asked, name) => {
            dependencies.change({ type: 'name', askedNameId: asked.id, name })
        },
        placeParty,
        turnParty: facing => {
            dependencies.change({ type: 'party', facing })
        },
        toggleMemory: (memoryId, isHeld) => {
            dependencies.change({ type: 'memory', memoryId, isHeld })
        },
        toggleEnding: (endingId, isHeld) => {
            dependencies.change({ type: 'ending', endingId, isHeld })
        },
        pressKey,
    }
}
