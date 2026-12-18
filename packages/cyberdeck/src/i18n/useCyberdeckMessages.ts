import type { ImportProblem } from '@cyberdeck/core'
import { useLocale } from '@cyberdeck/stage'
import { computed, type ComputedRef } from 'vue'
import { useMessages, type Messages } from './messages'
import { problemWording } from './problemSentences'

/** The messages of one area (`storyboard`, `cast`…) in the language the editor provides, following it as it changes. */
export function useCyberdeckMessages<Area extends keyof Messages>(area: Area): ComputedRef<Messages[Area]> {
    const messages = useMessages()

    return computed(() => messages.value[area])
}

/** Words a problem of a text in the language the editor provides at the time it is asked. */
export function useProblemWording(): (problem: ImportProblem) => string {
    const locale = useLocale()

    return problemWording(() => locale.value)
}
