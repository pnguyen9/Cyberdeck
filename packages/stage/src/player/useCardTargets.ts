import { normalizeName, type CardRow, type StoredChoice } from '@cyberdeck/core'
import { computed, onScopeDispose, readonly, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ScheduledTask, Scheduler } from '../ports/timers'
import { ARMING_DELAY_MILLISECONDS } from './useChoiceMenu'
import type { CardIdentity } from './partyCards'

/** A card a choice on cards offers: the card, and the option naming it. */
export interface CardTarget extends CardIdentity {
    optionId: string
}

/** What a row of cards shows of the targets: the keys of the cards offered, and the one highlighted. None outside its choice. */
export interface RowTargets {
    keys: readonly string[]
    highlightedKey: string | null
}

const NO_TARGETS: RowTargets = { keys: [], highlightedKey: null }

export interface CardTargetsDependencies {
    /** The choice shown, null at any other stop. */
    choice: () => StoredChoice | null
    /** The cards of a row, in order. */
    cards: (row: CardRow) => readonly CardIdentity[]
    /** The place of the option selected as the choice appears (`useRememberedOption`), null for none. */
    selectedIndex: (choice: StoredChoice) => number | null
    /** `, buttons stay`: the choice came back while the staging after the pick plays, and takes no pick yet. */
    isHeld: () => boolean
    choose: (optionId: string) => void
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
    /** The character of the foe highlighted, whose picture on the stage shows the target too. Null when targeting the party. */
    targetedCharacterId: ComputedRef<string | null>
    /** Whether the cards take picks yet: as options do, they wait a moment after appearing. */
    isArmed: Readonly<Ref<boolean>>
    /** Moves the highlight along the row, by `step` cards, around from one end to the other. */
    move: (step: number) => void
    /** Picks the card highlighted. */
    pick: () => void
    /** Picks a card clicked or tapped, by its key. */
    pickCard: (key: string) => void
}

/**
 * A choice picked on the cards of the party's or the foes' row: the arrows move a highlight from card to card, Enter
 * or a click picks one, which picks the option naming it. The highlight starts on the option the choice opens on, as
 * the remembered option or backing out puts it, else on the first card.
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
    const isArmed = ref(false)
    let armingTimer: ScheduledTask | undefined

    function startingIndex(choice: StoredChoice): number {
        const selected = dependencies.selectedIndex(choice)
        const optionId = selected === null ? undefined : choice.options[selected]?.id

        return Math.max(0, targets.value.findIndex(target => target.optionId === optionId))
    }

    watch(() => (row.value === null ? null : dependencies.choice()), choice => {
        armingTimer?.cancel()
        isArmed.value = false

        if (choice !== null) {
            highlightedIndex.value = startingIndex(choice)
            armingTimer = dependencies.scheduler.start(() => {
                isArmed.value = true
            }, ARMING_DELAY_MILLISECONDS)
        }
    }, { immediate: true })
    onScopeDispose(() => armingTimer?.cancel())

    const highlighted = computed(() => targets.value[Math.min(highlightedIndex.value, targets.value.length - 1)] ?? null)

    function choose(target: CardTarget | null | undefined) {
        if (target != null && isArmed.value && !dependencies.isHeld()) {
            dependencies.choose(target.optionId)
        }
    }

    const highlightedKey = computed(() => highlighted.value?.key ?? null)

    return {
        row,
        targets,
        highlightedKey,
        rowTargets: computed(() => {
            const shown = { keys: targets.value.map(target => target.key), highlightedKey: highlightedKey.value }

            return { party: row.value === 'party' ? shown : NO_TARGETS, foes: row.value === 'foes' ? shown : NO_TARGETS }
        }),
        targetedCharacterId: computed(() => row.value === 'foes' ? (highlighted.value?.characterId ?? null) : null),
        isArmed: readonly(isArmed),
        move: step => {
            const count = targets.value.length

            if (count > 0) {
                highlightedIndex.value = (((highlightedIndex.value + step) % count) + count) % count
            }
        },
        pick: () => choose(highlighted.value),
        pickCard: key => choose(targets.value.find(target => target.key === key)),
    }
}
