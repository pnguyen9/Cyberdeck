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
 * What a row of cards shows of the targets: the keys of the cards offered, the one the arrows or the pointer stand on,
 * which takes the focus when Tab comes back to the cards, and whether its highlight shows. None outside its choice.
 */
export interface RowTargets {
    keys: readonly string[]
    highlightedKey: string | null
    isHighlightShown: boolean
}

const NO_TARGETS: RowTargets = { keys: [], highlightedKey: null, isHighlightShown: false }

/**
 * What the foes' pictures show of the targets, at a choice on the foes' cards: each picture of a foe offered takes a
 * click and the pointer as its card does, and shows the red rectangle while its card does.
 */
export interface PictureTargets {
    /** The foes' cards offered, by key, whose sprites standing in a walk's or a street's view take a click. */
    keys: readonly string[]
    /**
     * The card each character offered on the stage stands for, by character: the one highlighted when it is of that
     * character, else the first of its cards, two rats sharing one picture.
     */
    characterKeys: Readonly<Record<string, string>>
    /** The card whose sprite shows the rectangle: the one highlighted while its highlight shows, null for none. */
    markedKey: string | null
    /** The character whose picture on the stage shows the rectangle, for the same card. */
    markedCharacterId: string | null
}

const NO_PICTURES: PictureTargets = { keys: [], characterKeys: {}, markedKey: null, markedCharacterId: null }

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
    /** The card the arrows or the pointer stand on, which Enter picks: its `cardKey`. */
    highlightedKey: ComputedRef<string | null>
    /** What each row shows of the targets. */
    rowTargets: ComputedRef<Readonly<Record<CardRow, RowTargets>>>
    /** What the foes' pictures, on the stage or standing in the view, show of the targets: none when targeting the party. */
    pictureTargets: ComputedRef<PictureTargets>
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
    /** Picks a card clicked or tapped, or its foe's picture, by the card's key. */
    pickCard: (key: string) => void
    /**
     * The pointer came over a card offered or its foe's picture, by the card's key, or left it: null. The card pointed at
     * takes the highlight, and the keyboard focus while the cards hold it, one card marked whichever moved last; with the
     * focus away, its highlight shows only while the pointer stays on it.
     */
    point: (key: string | null) => void
    /** A card took the keyboard focus. */
    noteFocus: () => void
    /** A card lost the keyboard focus: `isToElement`, to another element (Tab to a button), else to the page itself. */
    noteBlur: (isToElement: boolean) => void
}

/** The foes' pictures for the targets offered: the card highlighted marks its picture while its highlight shows. */
export function picturesOf(targets: readonly CardTarget[], highlighted: CardTarget | null, isHighlightShown: boolean): PictureTargets {
    const characterKeys: Record<string, string> = {}

    for (const target of targets) {
        if (!(target.characterId in characterKeys) || target.key === highlighted?.key) {
            characterKeys[target.characterId] = target.key
        }
    }
    const marked = isHighlightShown ? highlighted : null

    return {
        keys: targets.map(target => target.key),
        characterKeys,
        markedKey: marked?.key ?? null,
        markedCharacterId: marked?.characterId ?? null,
    }
}

/**
 * A choice picked on the cards of the party's or the foes' row: the arrows move a highlight from card to card, Enter
 * or a click picks one, which picks the option naming it; a foe's picture takes the click and the pointer as its card.
 * The highlight starts on the option the choice opens on, as the remembered option or backing out puts it, else on the
 * first card. The cards are one stop of the keyboard focus, which their highlighted card takes as they start to take
 * picks: Tab leaves them for the button backing out, which hides the highlight, and Shift+Tab comes back to them.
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
    const pointedKey = ref<string | null>(null)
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
        // A card offered again keeps no pointer from before: the element it entered may be gone, with no leave told.
        pointedKey.value = null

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
    const isHighlightShown = computed(() => focus.value !== 'away' || (pointedKey.value !== null && pointedKey.value === highlightedKey.value))
    const pictureTargets = computed((): PictureTargets => row.value === 'foes'
        ? picturesOf(targets.value, highlighted.value, isHighlightShown.value)
        : NO_PICTURES)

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
            const shown = {
                keys: targets.value.map(target => target.key),
                highlightedKey: highlightedKey.value,
                isHighlightShown: isHighlightShown.value,
            }

            return { party: row.value === 'party' ? shown : NO_TARGETS, foes: row.value === 'foes' ? shown : NO_TARGETS }
        }),
        pictureTargets,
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
            const fromTop = boxes[fromIndex]?.top ?? 0
            // The lowest card of a column goes on to the button backing out, not around to the column's top.
            const isPastLowest = direction === 'down' && (boxes[reached]?.top ?? 0) <= fromTop

            if (reached === count || (isPastLowest && backOut?.box() != null)) {
                backOut?.focus()
                return
            }
            highlightedIndex.value = reached
            focusHighlighted()
        },
        pick: () => choose(highlighted.value),
        pickCard: key => choose(targets.value.find(target => target.key === key)),
        point: key => {
            const index = targets.value.findIndex(target => target.key === key)

            // A card that left the row, or is not offered, under the pointer marks nothing.
            pointedKey.value = index === -1 ? null : key

            if (index !== -1 && index !== highlightedIndex.value) {
                highlightedIndex.value = index

                if (focus.value === 'cards') {
                    focusHighlighted()
                }
            }
        },
        noteFocus: () => {
            focus.value = 'cards'
        },
        noteBlur: isToElement => {
            focus.value = isToElement ? 'away' : 'none'
        },
    }
}
