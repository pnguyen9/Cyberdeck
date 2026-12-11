import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { AskedName, PlayerStep } from '@cyberdeck/core'

export interface AskedNameDependencies {
    step: () => PlayerStep
    /** The names the story asks for. */
    askedNames: () => readonly AskedName[]
    /** Gives the story the name typed. An empty name keeps the default. */
    answer: (typed: string) => void
}

export interface AskedNameQuestion {
    /** The name the player is asked for, with what stands in for it. Null while none is asked. */
    readonly asked: ComputedRef<AskedName | null>
    /** The field's text. */
    readonly typedName: Ref<string>
    /** Gives the name typed, and empties the field for the next question. */
    answer: () => void
}

/** A name the story asks the player for, `[ask: …]`, typed in a field. */
export function useAskedName(dependencies: AskedNameDependencies): AskedNameQuestion {
    const asked = computed(() => {
        const step = dependencies.step()

        return step.type === 'ask' ? dependencies.askedNames().find(candidate => candidate.id === step.ask.askedNameId) ?? null : null
    })
    const typedName = ref('')

    function answer() {
        const typed = typedName.value

        typedName.value = ''
        dependencies.answer(typed)
    }

    return { asked, typedName, answer }
}
