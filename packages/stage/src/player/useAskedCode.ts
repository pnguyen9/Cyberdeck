import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { Decision, PlayerStep } from '@cyberdeck/core'

export interface AskedCodeDependencies {
    step: () => PlayerStep
    decisions: () => readonly Decision[]
    /** Gives the story the code typed, which it finds right or wrong. */
    answer: (typed: string) => void
}

/** The code asked: the name of the decision it gives `right` or `wrong`. */
export interface AskedCode {
    name: string
}

export interface AskedCodeQuestion {
    /** Null while no code is asked. */
    readonly askedCode: ComputedRef<AskedCode | null>
    /** The field's text. */
    readonly typedCode: Ref<string>
    /** Whether something is typed: a code is never given empty. */
    readonly isTypedCodeTaken: ComputedRef<boolean>
    /** Gives the code typed, once there is one, and empties the field for the next question. */
    answerCode: () => void
}

/** A code the story asks the player for, `[ask code: …]`, typed or pasted in a field. */
export function useAskedCode(dependencies: AskedCodeDependencies): AskedCodeQuestion {
    const askedCode = computed((): AskedCode | null => {
        const step = dependencies.step()

        if (step.type !== 'askCode') {
            return null
        }
        return { name: dependencies.decisions().find(candidate => candidate.id === step.ask.decisionId)?.name ?? '?' }
    })
    const typedCode = ref('')
    const isTypedCodeTaken = computed(() => typedCode.value.trim() !== '')

    function answerCode() {
        if (askedCode.value === null || !isTypedCodeTaken.value) {
            return
        }
        const typed = typedCode.value

        typedCode.value = ''
        dependencies.answer(typed)
    }

    return { askedCode, typedCode, isTypedCodeTaken, answerCode }
}
