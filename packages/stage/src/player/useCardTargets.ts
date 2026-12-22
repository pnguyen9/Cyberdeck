import { normalizeName, type CardRow, type StoredChoice } from '@cyberdeck/core'
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { TargetDirection } from '../input/usePlayerInput'
import type { Scheduler } from '../ports/timers'
import { wrappedIndex } from '../shared/wrappedIndex'
import { useArming } from './useArming'
import { besidePlace, type CardIdentity } from './partyCards'

/** A card a choice on cards offers: the card, the option naming it, and its place in its row, from 0. */
export interface CardTarget extends CardIdentity {
    optionId: string
    place: number
}

/**
 * What a row of cards shows of the targets: the keys of the cards offered, the one the arrows stand on, which takes the
 * focus when Tab comes back to the cards, and whether its highlight shows. None outside its choice.
 */
export interface RowTargets {
    keys: readonly string[]
    highlightedKey: string | null
    isHighlightShown: boolean
    /** The card offered under the pointer, on the row or on its picture, which shows the rectangle too. */
    pointedKey: string | null
}

const NO_TARGETS: RowTargets = { keys: [], highlightedKey: null, isHighlightShown: false, pointedKey: null }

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
    /** The cards whose sprites show the rectangle: the one highlighted while its highlight shows, and the one pointed at. */
    markedKeys: readonly string[]
    /** The characters whose pictures on the stage show the rectangle, for the same cards. */
    markedCharacterIds: readonly string[]
}

const NO_PICTURES: PictureTargets = { keys: [], characterKeys: {}, markedKeys: [], markedCharacterIds: [] }

/**
 * Where the keyboard focus stands at a choice on cards: on one of its cards, away on another button (the one backing
 * out, the menu), or nowhere, the page itself having it.
 */
type TargetsFocus = 'cards' | 'away' | 'none'

export interface CardTargetsDependencies {
    /** The choice shown, null at any other stop. */
    choice: () => StoredChoice | null
    /** The cards of a row, in order. */
    cards: (row: CardRow) => readonly CardIdentity[]
    /** The place of the option selected as the choice appears (`useRememberedOption`), null for none. */
    selectedIndex: (choice: StoredChoice) => number | null
    /** `, buttons stay`: the choice came back while the staging after the pick plays, and takes no pick yet. */
    isHeld: () => boolean
    /**
     * Whether a row's cards stand in two columns, the first half on the left, the rest on the right (`besidePlace`): the
     * party's beside a framed view. Else they stand in a line.
     */
    isInColumns: (row: CardRow) => boolean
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
    /** Whether a card offered has the keyboard focus, where the arrows move it from card to card. */
    hasFocus: ComputedRef<boolean>
    /** What each row shows of the targets. */
    rowTargets: ComputedRef<Readonly<Record<CardRow, RowTargets>>>
    /** What the foes' pictures, on the stage or standing in the view, show of the targets: none when targeting the party. */
    pictureTargets: ComputedRef<PictureTargets>
    /** Whether the cards take picks yet: as options do, they wait a moment after appearing. */
    isArmed: Readonly<Ref<boolean>>
    /**
     * Moves the highlight to the next card that way: along a line of cards, left or up to the one before and right or
     * down to the one after, around from one end to the other; in two columns, up and down within the column, around
     * from its last card to its first, and left or right to the nearest card of the other column. The card reached takes
     * the focus.
     */
    move: (direction: TargetDirection) => void
    /** Picks the card highlighted. */
    pick: () => void
    /** Picks a card clicked or tapped, or its foe's picture, by the card's key. */
    pickCard: (key: string) => void
    /** The pointer came over a card offered or its foe's picture, by the card's key, or left it: null. */
    point: (key: string | null) => void
    /** A card took the keyboard focus. */
    noteFocus: () => void
    /** A card lost the keyboard focus: `isToElement`, to another element (Tab to a button), else to the page itself. */
    noteBlur: (isToElement: boolean) => void
}

/** Along a line of cards, left and up go to the card before, right and down to the card after. */
const LINE_STEPS: Readonly<Record<TargetDirection, number>> = { left: -1, up: -1, right: 1, down: 1 }

/**
 * The index of the target that a move that way reaches from the one at `index`, among targets standing in two
 * columns, in a row of `count` cards: the same one when no other target lies that way.
 */
export function columnMove(targets: readonly CardTarget[], count: number, index: number, direction: TargetDirection): number {
    const placed = targets.map((target, targetIndex) => ({ targetIndex, ...besidePlace(target.place, count) }))
    const here = placed[index]

    if (here === undefined) {
        return index
    }

    if (direction === 'up' || direction === 'down') {
        const inColumn = placed.filter(target => target.column === here.column)

        return inColumn[wrappedIndex(inColumn.indexOf(here), LINE_STEPS[direction], inColumn.length)]?.targetIndex ?? index
    }
    const distance = (target: typeof here) => Math.abs(target.line - here.line)
    const nearest = placed
        .filter(target => target.column !== here.column)
        .reduce<typeof here | undefined>((best, target) => best === undefined || distance(target) < distance(best) ? target : best, undefined)

    return nearest?.targetIndex ?? index
}

/**
 * The foes' pictures for the targets offered: the card highlighted marks its picture while its highlight shows, and the
 * card pointed at marks its own.
 */
export function picturesOf(
    targets: readonly CardTarget[],
    marks: { highlighted: CardTarget | null; isHighlightShown: boolean; pointedKey: string | null },
): PictureTargets {
    const characterKeys: Record<string, string> = {}

    for (const target of targets) {
        if (!(target.characterId in characterKeys) || target.key === marks.highlighted?.key) {
            characterKeys[target.characterId] = target.key
        }
    }
    const marked = targets.filter(target => (marks.isHighlightShown && target.key === marks.highlighted?.key) || target.key === marks.pointedKey)

    return {
        keys: targets.map(target => target.key),
        characterKeys,
        markedKeys: marked.map(target => target.key),
        markedCharacterIds: [...new Set(marked.map(target => target.characterId))],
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

        return dependencies.cards(row.value).flatMap((card, place) => {
            const option = options.find(candidate => normalizeName(candidate.text) === normalizeName(card.name))

            return option === undefined ? [] : [{ ...card, optionId: option.id, place }]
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
    const isHighlightShown = computed(() => focus.value !== 'away')
    // A card that left the row, or is not offered, under the pointer marks nothing.
    const offeredPointedKey = computed(() => (targets.value.some(target => target.key === pointedKey.value) ? pointedKey.value : null))
    const pictureTargets = computed((): PictureTargets => row.value === 'foes' ? picturesOf(targets.value, {
        highlighted: highlighted.value,
        isHighlightShown: isHighlightShown.value,
        pointedKey: offeredPointedKey.value,
    }) : NO_PICTURES)

    function focusHighlighted() {
        if (highlightedKey.value !== null) {
            dependencies.focusCard(highlightedKey.value)
        }
    }

    return {
        row,
        targets,
        highlightedKey,
        hasFocus: computed(() => focus.value === 'cards'),
        rowTargets: computed(() => {
            const shown = {
                keys: targets.value.map(target => target.key),
                highlightedKey: highlightedKey.value,
                isHighlightShown: isHighlightShown.value,
                pointedKey: offeredPointedKey.value,
            }

            return { party: row.value === 'party' ? shown : NO_TARGETS, foes: row.value === 'foes' ? shown : NO_TARGETS }
        }),
        pictureTargets,
        isArmed,
        move: direction => {
            const count = targets.value.length
            const index = Math.min(highlightedIndex.value, count - 1)

            if (count === 0) {
                return
            }
            highlightedIndex.value = row.value !== null && dependencies.isInColumns(row.value)
                ? columnMove(targets.value, dependencies.cards(row.value).length, index, direction)
                : wrappedIndex(index, LINE_STEPS[direction], count)
            focusHighlighted()
        },
        pick: () => choose(highlighted.value),
        pickCard: key => choose(targets.value.find(target => target.key === key)),
        point: key => {
            pointedKey.value = key
        },
        noteFocus: () => {
            focus.value = 'cards'
        },
        noteBlur: isToElement => {
            focus.value = isToElement ? 'away' : 'none'
        },
    }
}
