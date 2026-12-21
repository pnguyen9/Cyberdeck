import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { Messages } from '../i18n/messages'
import type { KeyUse } from '../input/keyUse'
import type { PartyCard } from './partyCards'

/** A key pressed on the party's cards: `key` as the keyboard event names it. */
export interface PartyOrderKeyPress {
    key: string
    isRepeat: boolean
}

/** What a drag carries for the page around it: some browsers start no drag without it. */
export interface DragData {
    setData: (format: string, data: string) => void
}

export interface PartyOrderDependencies {
    /** The party's cards, in the order they show. */
    cards: () => readonly PartyCard[]
    /** Sets the party in a new order, by character. */
    reorder: (characterIds: readonly string[]) => void
    /** Gives the keyboard focus to a card, by its key. */
    focusCard: (key: string) => void
    messages: () => Pick<Messages['player'], 'partyMemberLifted' | 'partyMemberMoved' | 'partyMemberDropped'>
}

export interface PartyOrder {
    /** The card the keyboard stands on, by key: null until the player first moves with it. */
    readonly focusedKey: Ref<string | null>
    /** The card lifted to be moved, by the keyboard or dragged: null when none is. */
    readonly liftedKey: Ref<string | null>
    /** The card a dragged one would take the place of, dropped now: null when none is. */
    readonly dropKey: Ref<string | null>
    /** Told to screen readers as a card is lifted, moved and set down. */
    readonly announcement: ComputedRef<string>
    /**
     * The arrows move from card to card, or move the card lifted one place, back or on; Enter or Space lifts the
     * card focused and sets it down; Escape sets a card lifted back where it was, and else goes on to close the panel.
     */
    pressKey: (press: PartyOrderKeyPress) => KeyUse
    onCardFocus: (key: string) => void
    dragStart: (key: string, data: DragData | null) => void
    dragOver: (key: string) => void
    /** Drops the card dragged in the place of the card given, the others making room. */
    drop: (key: string) => void
    dragEnd: () => void
}

/** The keys that move back or on along the cards, read in order: the cards wrap over lines, so up and down go along too. */
const STEPS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }

/** The keys that lift and set down a card. */
const LIFTING_KEYS: ReadonlySet<string> = new Set(['Enter', ' '])

/** The keys in a new order: the key given moved to the place `to`, the others keeping their order. */
function movedTo(keys: readonly string[], key: string, to: number): string[] {
    const others = keys.filter(candidate => candidate !== key)

    return [...others.slice(0, to), key, ...others.slice(to)]
}

/**
 * The party's cards set in the order the player wants, in the party check: dragged onto another card's place, or
 * lifted with the keyboard and moved along with the arrows. Each move sets the party's order at once.
 */
export function usePartyOrder(dependencies: PartyOrderDependencies): PartyOrder {
    const focusedKey = ref<string | null>(null)
    const liftedKey = ref<string | null>(null)
    const dropKey = ref<string | null>(null)
    /** The order before the card lifted with the keyboard moved, which Escape sets back. */
    let orderBeforeLift: string[] | null = null
    const said = ref<{ kind: 'lifted' | 'moved' | 'dropped'; key: string } | null>(null)

    const keys = () => dependencies.cards().map(card => card.key)
    const characterOf = (key: string) => dependencies.cards().find(card => card.key === key)?.characterId

    function reorder(orderedKeys: readonly string[]) {
        const characterIds = orderedKeys.flatMap(key => characterOf(key) ?? [])

        if (orderedKeys.some((key, place) => keys()[place] !== key)) {
            dependencies.reorder(characterIds)
        }
    }

    function focus(key: string) {
        focusedKey.value = key
        dependencies.focusCard(key)
    }

    function moveLifted(key: string, step: number) {
        const order = keys()
        const to = Math.min(Math.max(order.indexOf(key) + step, 0), order.length - 1)

        reorder(movedTo(order, key, to))
        said.value = { kind: 'moved', key }
        focus(key)
    }

    function toggleLift(key: string) {
        if (liftedKey.value === null) {
            liftedKey.value = key
            orderBeforeLift = keys()
            said.value = { kind: 'lifted', key }
        } else {
            liftedKey.value = null
            orderBeforeLift = null
            said.value = { kind: 'dropped', key }
        }
    }

    function pressKey(press: PartyOrderKeyPress): KeyUse {
        const order = keys()
        const current = focusedKey.value !== null && order.includes(focusedKey.value) ? focusedKey.value : null
        const step = STEPS[press.key]

        if (press.key === 'Escape') {
            if (liftedKey.value === null || orderBeforeLift === null) {
                return 'unused'
            }
            const lifted = liftedKey.value

            reorder(orderBeforeLift)
            toggleLift(lifted)
            return 'kept'
        }

        if (step !== undefined) {
            if (liftedKey.value !== null) {
                moveLifted(liftedKey.value, step)
            } else {
                const at = current === null ? (step > 0 ? -1 : order.length) : order.indexOf(current)
                const next = order[Math.min(Math.max(at + step, 0), order.length - 1)]

                if (next !== undefined) {
                    focus(next)
                }
            }
            return 'kept'
        }

        if (LIFTING_KEYS.has(press.key)) {
            if (current !== null && !press.isRepeat) {
                toggleLift(current)
            }
            return 'kept'
        }
        return 'unused'
    }

    return {
        focusedKey,
        liftedKey,
        dropKey,
        announcement: computed(() => {
            const shown = said.value
            const place = shown === null ? -1 : keys().indexOf(shown.key)
            const card = dependencies.cards()[place]

            if (shown === null || card === undefined) {
                return ''
            }
            const messages = dependencies.messages()
            const words = { name: card.name, place: place + 1, count: keys().length }

            return shown.kind === 'lifted' ? messages.partyMemberLifted(words)
                : shown.kind === 'moved' ? messages.partyMemberMoved(words) : messages.partyMemberDropped(words)
        }),
        pressKey,
        onCardFocus: key => {
            focusedKey.value = key
        },
        dragStart: (key, data) => {
            data?.setData('text/plain', dependencies.cards().find(card => card.key === key)?.name ?? key)
            liftedKey.value = key
            orderBeforeLift = null
        },
        dragOver: key => {
            dropKey.value = liftedKey.value === null || key === liftedKey.value ? null : key
        },
        drop: key => {
            const lifted = liftedKey.value

            if (lifted !== null && lifted !== key) {
                reorder(movedTo(keys(), lifted, keys().indexOf(key)))
                said.value = { kind: 'dropped', key: lifted }
            }
            liftedKey.value = null
            dropKey.value = null
        },
        dragEnd: () => {
            liftedKey.value = null
            dropKey.value = null
        },
    }
}
