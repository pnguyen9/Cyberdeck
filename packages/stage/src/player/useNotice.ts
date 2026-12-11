import { onScopeDispose, readonly, ref, type Ref } from 'vue'
import type { ScheduledTask, Scheduler } from '../playback/timers'

/** How long a notice stays over the stage. */
export const NOTICE_MILLISECONDS = 3500

export interface Notice {
    /** The message shown over the stage, null while none is. */
    readonly message: Readonly<Ref<string | null>>
    /** Shows a message for a while, in place of the one shown. */
    show: (message: string) => void
}

/** A short message over the stage: saved, loaded, locked, refused. */
export function useNotice(scheduler: Scheduler): Notice {
    const message = ref<string | null>(null)
    let hiding: ScheduledTask | undefined

    function show(shown: string) {
        hiding?.cancel()
        message.value = shown
        hiding = scheduler.start(() => {
            message.value = null
        }, NOTICE_MILLISECONDS)
    }

    onScopeDispose(() => hiding?.cancel())
    return { message: readonly(message), show }
}
