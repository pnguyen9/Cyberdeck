import { onMounted, onUnmounted } from 'vue'
import { useEditorNavigation, type LeaveGuard } from './session/editorNavigation'
import { useEditorSurroundings } from './editorSurroundings'

/** Lets the author leave at once when nothing is unsaved, else hands `ask` the way to leave and holds them. */
export function leaveGuardOf(hasChanges: () => boolean, ask: (proceed: () => void) => void): LeaveGuard {
    return proceed => {
        if (!hasChanges()) {
            return true
        }
        ask(proceed)
        return false
    }
}

/**
 * Keeps what a tab has not saved: another tab or leaving the project waits for `ask` to have the
 * author save or drop it, and the page asks before it is closed or reloaded.
 */
export function useUnsavedChanges(hasChanges: () => boolean, ask: (proceed: () => void) => void) {
    const { setLeaveGuard } = useEditorNavigation()
    const { warnBeforeClosing } = useEditorSurroundings()
    let stopWarning = () => {}

    onMounted(() => {
        setLeaveGuard(leaveGuardOf(hasChanges, ask))
        stopWarning = warnBeforeClosing(hasChanges)
    })
    onUnmounted(() => {
        setLeaveGuard(null)
        stopWarning()
    })
}
