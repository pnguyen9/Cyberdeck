import { onMounted, onUnmounted } from 'vue'
import { useEditorNavigation } from './editorNavigation'
import { useEditorSurroundings } from './editorSurroundings'

/**
 * Keeps what a tab has not saved: another tab or leaving the project waits for `ask` to have the
 * author save or drop it, and the page asks before it is closed or reloaded.
 */
export function useUnsavedChanges(hasChanges: () => boolean, ask: (proceed: () => void) => void) {
    const { setLeaveGuard } = useEditorNavigation()
    const { warnBeforeClosing } = useEditorSurroundings()
    let stopWarning = () => {}

    onMounted(() => {
        setLeaveGuard(proceed => {
            if (!hasChanges()) {
                return true
            }
            ask(proceed)
            return false
        })
        stopWarning = warnBeforeClosing(hasChanges)
    })
    onUnmounted(() => {
        setLeaveGuard(null)
        stopWarning()
    })
}
