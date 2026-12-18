import { computed, type ComputedRef } from 'vue'
import { useMessages, type Messages } from './messages'

/** The messages of one area (`storyboard`, `cast`…) in the language the editor provides, following it as it changes. */
export function useCyberdeckMessages<Area extends keyof Messages>(area: Area): ComputedRef<Messages[Area]> {
    const messages = useMessages()

    return computed(() => messages.value[area])
}
