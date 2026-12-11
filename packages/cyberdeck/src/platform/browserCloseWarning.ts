import type { CloseWarning } from '../projects/editorSurroundings'

/** The browser's own question before the page is closed or reloaded, asked while there are changes. */
export const browserCloseWarning: CloseWarning = hasChanges => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
        if (hasChanges()) {
            event.preventDefault()
        }
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
}
