import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { codeLength, MAXIMUM_CODE_LENGTH, nameOf, type Decision, type PlayerStep } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

/** The player's messages that word the code asked. */
export type AskedCodeMessages = Pick<Messages['player'], 'codeTooLong'>

export interface AskedCodeDependencies {
    step: () => PlayerStep
    decisions: () => readonly Decision[]
    messages: () => AskedCodeMessages
    /** Gives the story the code typed, which it finds right or wrong. */
    answer: (typed: string) => void
}

/** The code asked: the name on the field, the one the tag gives it (`Riddle as Énigme`) or that of the decision it gives `right` or `wrong`. */
export interface AskedCode {
    name: string
}

export interface AskedCodeQuestion {
    /** Null while no code is asked. */
    readonly askedCode: ComputedRef<AskedCode | null>
    /** The field's text. */
    readonly typedCode: Ref<string>
    /** Under the field: why the code typed cannot be given, null while it can or nothing is typed. */
    readonly typedCodeNote: ComputedRef<string | null>
    /** Whether a code is typed, not longer than a code may be: a code is never given empty. */
    readonly isTypedCodeTaken: ComputedRef<boolean>
    /** Gives the code typed, once there is one, and empties the field for the next question. */
    answerCode: () => void
}

/**
 * A code the story asks the player for, `[ask code: …]`, typed or pasted in a field. Its length is
 * counted as the import counts the answers: in characters, the spaces around it left out.
 */
export function useAskedCode(dependencies: AskedCodeDependencies): AskedCodeQuestion {
    const askedCode = computed((): AskedCode | null => {
        const step = dependencies.step()

        return step.type === 'askCode' ? { name: step.ask.shownAs ?? nameOf(dependencies.decisions(), step.ask.decisionId) } : null
    })
    const typedCode = ref('')
    const isTooLong = computed(() => codeLength(typedCode.value) > MAXIMUM_CODE_LENGTH)
    const typedCodeNote = computed(() => isTooLong.value ? dependencies.messages().codeTooLong({ maximum: MAXIMUM_CODE_LENGTH }) : null)
    const isTypedCodeTaken = computed(() => typedCode.value.trim() !== '' && !isTooLong.value)

    function answerCode() {
        if (askedCode.value === null || !isTypedCodeTaken.value) {
            return
        }
        const typed = typedCode.value

        typedCode.value = ''
        dependencies.answer(typed)
    }

    return { askedCode, typedCode, typedCodeNote, isTypedCodeTaken, answerCode }
}
