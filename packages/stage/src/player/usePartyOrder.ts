import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { Messages } from '../i18n/messages'
import { ARROW_DIRECTIONS, boxToward, type Box, type Direction } from '../input/arrowNavigation'
import type { KeyUse } from '../input/keyUse'
import { createPointerDrag, type PointerPlace } from '../input/pointerDrag'
import type { PartyCard } from './partyCards'

/** A key pressed on the party's cards: `key` as the keyboard event names it. */
export interface PartyOrderKeyPress {
    key: string
    isRepeat: boolean
}

export interface PartyOrderDependencies {
    /** The party's cards, in the order they show. */
    cards: () => readonly PartyCard[]
    /** Sets the party in a new order, by character. */
    reorder: (characterIds: readonly string[]) => void
    /** Gives the keyboard focus to a card, by its key, once the cards stand in the order last set. */
    focusCard: (key: string) => void
    /** The card standing under a point of the window, by its key, other than `except`: null between cards. */
    cardAt: (x: number, y: number, except: string | null) => string | null
    /** Where the cards stand on the screen, in the order they show: null for one not drawn. */
    cardBoxes: () => readonly (Box | null)[]
    /** How many of the window's pixels make one of the cards' own, the stage being drawn scaled. */
    scale: () => number
    messages: () => Pick<Messages['player'], 'partyMemberLifted' | 'partyMemberMoved' | 'partyMemberDropped' | 'partyMemberPutBack'>
}

export interface PartyOrder {
    /** The card the keyboard stands on, by key: null until the player first moves with it. */
    readonly focusedKey: Ref<string | null>
    /** The card lifted to be moved, by the keyboard, a tap or a drag: null when none is. */
    readonly liftedKey: Ref<string | null>
    /** The card a dragged one would take the place of, dropped now: null when none is. */
    readonly dropKey: Ref<string | null>
    /** How the card dragged is drawn, following the pointer: empty while none is dragged. */
    readonly draggedStyle: ComputedRef<Record<string, string>>
    /** Told to screen readers as a card is lifted, moved, set down and put back. */
    readonly announcement: ComputedRef<string>
    /**
     * The arrows move from card to card the way the cards stand (`boxToward`); with a card lifted, left and right move
     * it one place back or on, up and down to the place of the card above or below it. Enter or Space lifts the card
     * focused and sets it down; Escape puts a card lifted back where it was, and else goes on to close the panel.
     */
    pressKey: (press: PartyOrderKeyPress) => KeyUse
    onCardFocus: (key: string) => void
    /**
     * A click on a card: a tap, as `tap` reads it, when no pointer's tap or drag just took it; a screen reader's or a
     * pen's click without pointer events among them.
     */
    onCardClick: (key: string) => void
    /** A pointer pressed, moved, let go of or taken away by the browser: a drag of a card onto another's place. */
    pointerDown: (place: PointerPlace) => void
    pointerMove: (place: PointerPlace) => void
    pointerUp: (place: PointerPlace) => void
    pointerCancel: (pointerId: number) => void
}

/** The keys that lift and set down a card. */
const LIFTING_KEYS: ReadonlySet<string> = new Set(['Enter', ' '])

/** The keys in a new order: the key given moved to the place `to`, the others keeping their order. */
function movedTo(keys: readonly string[], key: string, to: number): string[] {
    const others = keys.filter(candidate => candidate !== key)

    return [...others.slice(0, to), key, ...others.slice(to)]
}

/**
 * The party's cards set in the order the player wants, in the party check: dragged onto another card's place with the
 * mouse, a finger or a pen; tapped, then the place tapped; or lifted with the keyboard and moved along with the arrows.
 * Each move sets the party's order at once.
 */
export function usePartyOrder(dependencies: PartyOrderDependencies): PartyOrder {
    const focusedKey = ref<string | null>(null)
    const liftedKey = ref<string | null>(null)
    const dropKey = ref<string | null>(null)
    const dragOffset = ref<{ x: number; y: number } | null>(null)
    /** The order as the card was lifted, which putting it back sets again. */
    let orderBeforeLift: string[] | null = null
    /** A pointer's tap or drag just ended: the click the browser may send after it is theirs, done already. */
    let isClickTaken = false
    /** A card is dragged: the card under the pointer is the one beneath it. */
    let isDragging = false
    const said = ref<{ kind: 'lifted' | 'moved' | 'dropped' | 'putBack'; key: string } | null>(null)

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

    function lift(key: string) {
        liftedKey.value = key
        orderBeforeLift = keys()
        said.value = { kind: 'lifted', key }
    }

    function setDown(key: string, kind: 'dropped' | 'putBack') {
        isDragging = false
        liftedKey.value = null
        dropKey.value = null
        dragOffset.value = null
        orderBeforeLift = null
        said.value = { kind, key }
    }

    function putBack() {
        const lifted = liftedKey.value

        if (lifted !== null) {
            reorder(orderBeforeLift ?? keys())
            setDown(lifted, 'putBack')
            focus(lifted)
        }
    }

    function dropOn(lifted: string, target: string) {
        reorder(movedTo(keys(), lifted, keys().indexOf(target)))
        setDown(lifted, 'dropped')
        focus(lifted)
    }

    /** The place of the card an arrow reaches from the one at `index`, the way the cards stand. */
    const placeToward = (index: number, direction: Direction) => boxToward(dependencies.cardBoxes(), index, direction)

    function moveLifted(key: string, direction: Direction) {
        const order = keys()
        const index = order.indexOf(key)
        const to = direction === 'left' || direction === 'right'
            ? Math.min(Math.max(index + (direction === 'left' ? -1 : 1), 0), order.length - 1)
            : placeToward(index, direction)

        reorder(movedTo(order, key, to))
        said.value = { kind: 'moved', key }
        focus(key)
    }

    function moveFocus(direction: Direction) {
        const order = keys()
        const current = focusedKey.value !== null && order.includes(focusedKey.value) ? focusedKey.value : null
        const isForward = direction === 'right' || direction === 'down'
        const next = order[current === null ? (isForward ? 0 : order.length - 1) : placeToward(order.indexOf(current), direction)]

        if (next !== undefined) {
            focus(next)
        }
    }

    function pressKey(press: PartyOrderKeyPress): KeyUse {
        const direction = ARROW_DIRECTIONS[press.key]

        if (press.key === 'Escape') {
            if (liftedKey.value === null) {
                return 'unused'
            }
            putBack()
            return 'kept'
        }

        if (direction !== undefined) {
            if (liftedKey.value === null) {
                moveFocus(direction)
            } else {
                moveLifted(liftedKey.value, direction)
            }
            return 'kept'
        }

        if (LIFTING_KEYS.has(press.key)) {
            const focused = focusedKey.value

            if (focused !== null && keys().includes(focused) && !press.isRepeat) {
                if (liftedKey.value === null) {
                    lift(focused)
                } else {
                    setDown(liftedKey.value, 'dropped')
                }
            }
            return 'kept'
        }
        return 'unused'
    }

    /** A tap or a click on a card: the first lifts it, a second on another card drops it there, one on itself puts it back. */
    function tap(key: string) {
        const lifted = liftedKey.value

        if (lifted === null) {
            lift(key)
        } else if (lifted === key) {
            putBack()
        } else {
            dropOn(lifted, key)
        }
    }

    const drag = createPointerDrag<string>({
        tap,
        itemAt: (pointX, pointY) => dependencies.cardAt(pointX, pointY, isDragging ? liftedKey.value : null),
        start: key => {
            // A card lifted before stays where its moves put it: the drag lifts the card under the pointer.
            isDragging = true
            liftedKey.value = key
            orderBeforeLift = keys()
        },
        over: key => {
            dropKey.value = key === liftedKey.value ? null : key
        },
        drop: key => {
            const lifted = liftedKey.value

            if (lifted !== null && key !== null && key !== lifted) {
                dropOn(lifted, key)
            } else if (lifted !== null) {
                setDown(lifted, 'putBack')
            }
        },
        cancel: putBack,
    })

    return {
        focusedKey,
        liftedKey,
        dropKey,
        draggedStyle: computed(() => {
            const offset = dragOffset.value
            const scale = dependencies.scale()

            return offset === null ? {} : { transform: `translate(${String(offset.x / scale)}px, ${String(offset.y / scale)}px)` }
        }),
        announcement: computed(() => {
            const shown = said.value
            const place = shown === null ? -1 : keys().indexOf(shown.key)
            const card = dependencies.cards()[place]

            if (shown === null || card === undefined) {
                return ''
            }
            const messages = dependencies.messages()
            const words = { name: card.name, place: place + 1, count: keys().length }
            const byKind = {
                lifted: messages.partyMemberLifted,
                moved: messages.partyMemberMoved,
                dropped: messages.partyMemberDropped,
                putBack: messages.partyMemberPutBack,
            }

            return byKind[shown.kind](words)
        }),
        pressKey,
        onCardFocus: key => {
            focusedKey.value = key
        },
        onCardClick: key => {
            if (isClickTaken) {
                isClickTaken = false
            } else {
                tap(key)
            }
        },
        pointerDown: place => {
            isClickTaken = false
            drag.down(place)
        },
        pointerMove: place => {
            const offset = drag.move(place)

            if (offset !== null) {
                dragOffset.value = offset
            }
        },
        pointerUp: place => {
            isClickTaken = drag.up(place)
        },
        pointerCancel: pointerId => {
            drag.cancel(pointerId)
        },
    }
}
