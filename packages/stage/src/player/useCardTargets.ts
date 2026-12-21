import { normalizeName, type CardRow, type StoredChoice } from '@cyberdeck/core'
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { boxToward, type Box, type Direction } from '../input/arrowNavigation'
import type { Scheduler } from '../ports/timers'
import { useArming } from './useArming'
import type { CardIdentity } from './partyCards'

/** A card a choice on cards offers: the card and the option naming it. */
export interface CardTarget extends CardIdentity {
    optionId: string
}

/**
 * What a row of cards shows of the targets: the keys of the cards offered, the one the arrows stand on, which takes the
 * focus when Tab comes back to the cards, and whether its highlight shows. None outside its choice.
 */
export interface RowTargets {
    keys: readonly string[]
    highlightedKey: string | null
    isHighlightShown: boolean
}

const NO_TARGETS: RowTargets = { keys: [], highlightedKey: null, isHighlightShown: false }

/**
 * Where the keyboard focus stands at a choice on cards: on one of its cards, away on another button (the one backing
 * out, the menu), or nowhere, the page itself having it.
 */
type TargetsFocus = 'cards' | 'away' | 'none'

/** The button backing out of a choice on cards, `[cancel]`, which the arrows reach as they reach the cards. */
export interface BackOutButton {
    /** Where it stands, in the unit of the cards' boxes. */
    box: () => Box | null
    hasFocus: () => boolean
    focus: () => void
}

export interface CardTargetsDependencies {
    /** The choice shown, null at any other stop. */
    choice: () => StoredChoice | null
    /** The cards of a row, in order. */
    cards: (row: CardRow) => readonly CardIdentity[]
    /** The place of the option selected as the choice appears (`useRememberedOption`), null for none. */
    selectedIndex: (choice: StoredChoice) => number | null
    /** `, buttons stay`: the choice came back while the staging after the pick plays, and takes no pick yet. */
    isHeld: () => boolean
    /** Where a card offered stands, by its key: null for one not drawn. */
    cardBox: (key: string) => Box | null
    /** The button backing out of the choice, null for none. */
    backOut: () => BackOutButton | null
    choose: (optionId: string) => void
    /** Gives the keyboard focus to a card offered, by its key. */
    focusCard: (key: string) => void
    scheduler: Scheduler
}

export interface CardTargets {
    /** The row whose cards the choice shown is picked on, `[choice: Target on foes]`: null for any other stop. */
    row: ComputedRef<CardRow | null>
    /** The cards offered, in the row's order, each with the option naming it. */
    targets: ComputedRef<readonly CardTarget[]>
    /** The card the arrows stand on, which Enter picks: its `cardKey`. */
    highlightedKey: ComputedRef<string | null>
    /** What each row shows of the targets. */
    rowTargets: ComputedRef<Readonly<Record<CardRow, RowTargets>>>
    /**
     * The character of the foe highlighted, whose picture on the stage shows the target too. Null when targeting the
     * party, and while the focus is away on another button.
     */
    targetedCharacterId: ComputedRef<string | null>
    /** The foe's card highlighted, its `cardKey`, whose sprite standing in a walk's or a street's view shows the target too. Null as above. */
    targetedFoeKey: ComputedRef<string | null>
    /** Whether the cards take picks yet: as options do, they wait a moment after appearing. */
    isArmed: Readonly<Ref<boolean>>
    /**
     * Moves the highlight to the next card that way, from the card highlighted, or from the button backing out while it
     * has the focus, the way they stand on the screen (`boxToward`): the card reached takes the focus. The button
     * backing out is reached the same way, taking the focus and hiding the highlight.
     */
    move: (direction: Direction) => void
    /** Picks the card highlighted. */
    pick: () => void
    /** Picks a card clicked or tapped, by its key. */
    pickCard: (key: string) => void
    /** A card took the keyboard focus. */
    noteFocus: () => void
    /** A card lost the keyboard focus: `isToElement`, to another element (Tab to a button), else to the page itself. */
    noteBlur: (isToElement: boolean) => void
}

/**
 * A choice picked on the cards of the party's or the foes' row: the arrows move a highlight from card to card, Enter
 * or a click picks one, which picks the option naming it. The highlight starts on the option the choice opens on, as
 * the remembered option or backing out puts it, else on the first card. The cards are one stop of the keyboard focus,
 * which their highlighted card takes as they start to take picks: Tab leaves them for the button backing out, which
 * hides the highlight, and Shift+Tab comes back to them.
 */
export function useCardTargets(dependencies: CardTargetsDependencies): CardTargets {
    const row = computed(() => dependencies.choice()?.onCards ?? null)
    const targets = computed((): CardTarget[] => {
        const choice = dependencies.choice()

        if (choice === null || row.value === null) {
            return []
        }
        const options = choice.options.filter(option => option.cancel !== true)

        return dependencies.cards(row.value).flatMap(card => {
            const option = options.find(candidate => normalizeName(candidate.text) === normalizeName(card.name))

            return option === undefined ? [] : [{ ...card, optionId: option.id }]
        })
    })
    const highlightedIndex = ref(0)
    const focus = ref<TargetsFocus>('none')
    // A player who Tabs to another button before the cards take picks keeps the focus there.
    const { isArmed, rearm, disarm } = useArming(dependencies.scheduler, () => {
        if (focus.value !== 'away') {
            focusHighlighted()
        }
    })

    function startingIndex(choice: StoredChoice): number {
        const selected = dependencies.selectedIndex(choice)
        const optionId = selected === null ? undefined : choice.options[selected]?.id

        return Math.max(0, targets.value.findIndex(target => target.optionId === optionId))
    }

    watch(() => (row.value === null ? null : dependencies.choice()), choice => {
        if (choice === null) {
            disarm()
            return
        }
        highlightedIndex.value = startingIndex(choice)

        // A card kept from the choice before may still hold the focus, and takes no new focus event to say so.
        if (focus.value === 'away') {
            focus.value = 'none'
        }
        rearm()
    }, { immediate: true })

    const highlighted = computed(() => targets.value[Math.min(highlightedIndex.value, targets.value.length - 1)] ?? null)

    function choose(target: CardTarget | null | undefined) {
        if (target != null && isArmed.value && !dependencies.isHeld()) {
            dependencies.choose(target.optionId)
        }
    }

    const highlightedKey = computed(() => highlighted.value?.key ?? null)
    const isHighlightShown = computed(() => focus.value !== 'away')

    function focusHighlighted() {
        if (highlightedKey.value !== null) {
            dependencies.focusCard(highlightedKey.value)
        }
    }

    return {
        row,
        targets,
        highlightedKey,
        rowTargets: computed(() => {
            const shown = { keys: targets.value.map(target => target.key), highlightedKey: highlightedKey.value, isHighlightShown: isHighlightShown.value }

            return { party: row.value === 'party' ? shown : NO_TARGETS, foes: row.value === 'foes' ? shown : NO_TARGETS }
        }),
        targetedCharacterId: computed(() => row.value === 'foes' && isHighlightShown.value ? (highlighted.value?.characterId ?? null) : null),
        targetedFoeKey: computed(() => row.value === 'foes' && isHighlightShown.value ? highlightedKey.value : null),
        isArmed,
        move: direction => {
            const count = targets.value.length

            if (count === 0) {
                return
            }
            const backOut = dependencies.backOut()
            const boxes = [...targets.value.map(target => dependencies.cardBox(target.key)), backOut?.box() ?? null]
            const fromIndex = backOut?.hasFocus() === true ? count : Math.min(highlightedIndex.value, count - 1)
            const reached = boxToward(boxes, fromIndex, direction)

            if (reached === count) {
                backOut?.focus()
                return
            }
            highlightedIndex.value = reached
            focusHighlighted()
        },
        pick: () => choose(highlighted.value),
        pickCard: key => choose(targets.value.find(target => target.key === key)),
        noteFocus: () => {
            focus.value = 'cards'
        },
        noteBlur: isToElement => {
            focus.value = isToElement ? 'away' : 'none'
        },
    }
}
