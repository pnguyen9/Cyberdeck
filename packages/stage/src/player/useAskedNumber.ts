import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { readTypedNumber, shownAmount, type Counter, type PlayerStep } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

/** The player's messages that word the number asked. */
export type AskedNumberMessages = Pick<
    Messages['player'],
    'numberBetween' | 'numberAtLeast' | 'numberAtMost' | 'numberProposed' | 'numberUnderstood' | 'numberDigitsOnly' | 'numberDecimals'
>

export interface AskedNumberDependencies {
    step: () => PlayerStep
    counters: () => readonly Counter[]
    /** The game's language, which writes the numbers. */
    locale: () => string
    messages: () => AskedNumberMessages
    /** Gives the story the number typed, in the counter's units. Null takes the number proposed. */
    answer: (units: number | null) => void
}

/** The number asked: its counter, its bounds and the number proposed, as players read them. */
export interface AskedNumber {
    /** The name on the field: the one the tag gives it, `Bet as Mise`, or the counter's. */
    name: string
    counter: Pick<Counter, 'name' | 'decimals'>
    minimum: string | null
    maximum: string | null
    proposed: string
}

export interface AskedNumberQuestion {
    /** Null while no number is asked. */
    readonly askedNumber: ComputedRef<AskedNumber | null>
    /** The field's text. */
    readonly typedNumber: Ref<string>
    /** The bounds, worded. Empty when the number has none. */
    readonly boundsNote: ComputedRef<string>
    /** Under the field: the number understood, written as the game writes it, or why it cannot be taken. */
    readonly typedNumberNote: ComputedRef<string>
    /** Whether the field holds a number the story takes, nothing typed included. */
    readonly isTypedNumberTaken: ComputedRef<boolean>
    /** Gives the number typed, once the field takes it, and empties the field. */
    answerNumber: () => void
}

/** A number the story asks the player for, `[ask a number: …]`, read as it is typed. */
export function useAskedNumber(dependencies: AskedNumberDependencies): AskedNumberQuestion {
    const asking = computed(() => {
        const step = dependencies.step()

        if (step.type !== 'askNumber') {
            return null
        }
        const counter: Pick<Counter, 'name' | 'decimals'> =
            dependencies.counters().find(candidate => candidate.id === step.ask.counterId) ?? { name: '?' }
        const shown = (units: number) => shownAmount(units, counter, dependencies.locale())

        return { step, counter, shown }
    })

    const askedNumber = computed((): AskedNumber | null => {
        if (asking.value === null) {
            return null
        }
        const { step, counter, shown } = asking.value

        return {
            name: step.ask.shownAs ?? counter.name,
            counter,
            minimum: step.minimum === null ? null : shown(step.minimum),
            maximum: step.maximum === null ? null : shown(step.maximum),
            proposed: shown(step.proposed),
        }
    })
    const typedNumber = ref('')

    /** What the field makes of what is typed, as it is typed: nothing yet takes the number proposed. */
    const reading = computed(() => {
        const current = asking.value

        return current === null ? null : readTypedNumber(typedNumber.value, current.counter, current.step.minimum, current.step.maximum)
    })

    const boundsNote = computed(() => {
        const asked = askedNumber.value
        const text = dependencies.messages()

        if (asked === null || (asked.minimum === null && asked.maximum === null)) {
            return ''
        }
        return asked.minimum !== null && asked.maximum !== null ? text.numberBetween({ minimum: asked.minimum, maximum: asked.maximum })
            : asked.minimum !== null ? text.numberAtLeast({ minimum: asked.minimum }) : text.numberAtMost({ maximum: asked.maximum ?? '' })
    })

    const typedNumberNote = computed(() => {
        const current = asking.value
        const asked = askedNumber.value
        const read = reading.value
        const text = dependencies.messages()

        if (current === null || asked === null || read === null) {
            return ''
        }

        if ('units' in read) {
            return text.numberUnderstood({ shown: current.shown(read.units) })
        }

        switch (read.problem) {
            case 'empty':
                return text.numberProposed({ proposed: asked.proposed })
            case 'notANumber':
                return text.numberDigitsOnly
            case 'tooPrecise':
                return text.numberDecimals({ decimals: asked.counter.decimals ?? 0 })
            case 'belowMinimum':
                return text.numberAtLeast({ minimum: asked.minimum ?? '' })
            case 'aboveMaximum':
                return text.numberAtMost({ maximum: asked.maximum ?? '' })
        }
    })

    const isTypedNumberTaken = computed(() => reading.value !== null && ('units' in reading.value || reading.value.problem === 'empty'))

    function answerNumber() {
        const read = reading.value

        if (read === null || !isTypedNumberTaken.value) {
            return
        }
        typedNumber.value = ''
        dependencies.answer('units' in read ? read.units : null)
    }

    return { askedNumber, typedNumber, boundsNote, typedNumberNote, isTypedNumberTaken, answerNumber }
}
