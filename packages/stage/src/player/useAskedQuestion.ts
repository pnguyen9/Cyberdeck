import { computed, type ComputedRef, type Ref } from 'vue'
import { CODE_FIELD_LENGTH, MAXIMUM_ASKED_NAME_LENGTH, type AskedName, type Counter, type Decision, type PlayerStep } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import { useAskedCode, type AskedCodeMessages } from './useAskedCode'
import { useAskedName } from './useAskedName'
import { useAskedNumber, type AskedNumberMessages } from './useAskedNumber'

/** The characters a number's field holds: digits, a separator and decimals, with room to spare. */
const NUMBER_FIELD_LENGTH = 24

/** The player's messages that word the questions. */
export type AskedQuestionMessages = AskedNumberMessages & AskedCodeMessages & Pick<Messages['player'], 'codePlaceholder'>

export interface AskedQuestionDependencies {
    step: () => PlayerStep
    /** The names the story asks for. */
    askedNames: () => readonly AskedName[]
    counters: () => readonly Counter[]
    decisions: () => readonly Decision[]
    /** The game's language, which writes the numbers. */
    locale: () => string
    messages: () => AskedQuestionMessages
    /** Give the story what was typed, each to the question of its kind. */
    answers: {
        /** An empty name keeps the default. */
        name: (typed: string) => void
        /** In the counter's units. Null takes the number proposed. */
        number: (units: number | null) => void
        /** The story finds it right or wrong. */
        code: (typed: string) => void
    }
}

/** The field of the question asked, as its form shows it, whatever the story asks. */
export interface AskedField {
    readonly kind: 'name' | 'number' | 'code'
    /** The field's id, which its label points to. */
    readonly fieldId: string
    /** What is asked: the name asked for, the counter whose number is asked, or the decision the code gives. */
    readonly label: string
    readonly placeholder: string
    readonly maxlength: number
    /** The keyboard a phone shows for the field, when not the letters'. */
    readonly inputmode: 'decimal' | null
    /** Whether the field keeps what is typed as it is: no capital put first, no word corrected. */
    readonly isVerbatim: boolean
    /** The bounds of a number. Empty for none. */
    readonly bounds: string
    /** What the field says of the typed value. Null for none. */
    readonly note: string | null
    /** Whether the typed value can be given. */
    readonly isTaken: boolean
    /** The field's text. */
    readonly typed: Ref<string>
    /** Gives the typed value, once the field takes it, and empties the field for the next question. */
    readonly answer: () => void
}

export interface AskedQuestion {
    /** Null while nothing is asked. */
    readonly askedField: ComputedRef<AskedField | null>
    /** The name of what is asked, read aloud and announced. Null while nothing is asked. */
    askedLabel: () => string | null
}

/** The name, the number or the code the story asks the player for, as one field. */
export function useAskedQuestion(dependencies: AskedQuestionDependencies): AskedQuestion {
    const { step, messages, answers } = dependencies
    const name = useAskedName({ step, askedNames: dependencies.askedNames, answer: answers.name })
    const number = useAskedNumber({ step, counters: dependencies.counters, locale: dependencies.locale, messages, answer: answers.number })
    const code = useAskedCode({ step, decisions: dependencies.decisions, messages, answer: answers.code })
    const plainField = { inputmode: null, isVerbatim: false, bounds: '', note: null, isTaken: true }

    const askedField = computed((): AskedField | null => {
        const askedName = name.asked.value
        const askedNumber = number.askedNumber.value
        const askedCode = code.askedCode.value

        if (askedName !== null) {
            return {
                ...plainField,
                kind: 'name',
                fieldId: 'asked-name',
                label: askedName.name,
                placeholder: askedName.defaultName,
                maxlength: MAXIMUM_ASKED_NAME_LENGTH,
                typed: name.typedName,
                answer: name.answer,
            }
        }

        if (askedNumber !== null) {
            return {
                ...plainField,
                kind: 'number',
                fieldId: 'asked-number',
                label: askedNumber.counter.name,
                placeholder: askedNumber.proposed,
                maxlength: NUMBER_FIELD_LENGTH,
                inputmode: 'decimal',
                bounds: number.boundsNote.value,
                note: number.typedNumberNote.value,
                isTaken: number.isTypedNumberTaken.value,
                typed: number.typedNumber,
                answer: number.answerNumber,
            }
        }
        return askedCode === null ? null : {
            ...plainField,
            kind: 'code',
            fieldId: 'asked-code',
            label: askedCode.name,
            placeholder: messages().codePlaceholder,
            maxlength: CODE_FIELD_LENGTH,
            isVerbatim: true,
            note: code.typedCodeNote.value,
            isTaken: code.isTypedCodeTaken.value,
            typed: code.typedCode,
            answer: code.answerCode,
        }
    })

    return { askedField, askedLabel: () => askedField.value?.label ?? null }
}
