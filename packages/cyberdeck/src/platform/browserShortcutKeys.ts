import type { ShortcutKeys } from '../shortcuts/useShortcutsPanelKey'

/** Whether the keys go to a field being typed in. */
function isTypingIn(target: EventTarget | null) {
    return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

/** The keys pressed anywhere on the page, a press taken by the listener having its default cancelled. */
export const browserShortcutKeys: ShortcutKeys = {
    listen: take => {
        const onKeydown = (event: KeyboardEvent) => {
            if (take({ keys: event, isTyping: isTypingIn(event.target) })) {
                event.preventDefault()
            }
        }

        window.addEventListener('keydown', onKeydown)
        return () => window.removeEventListener('keydown', onKeydown)
    },
}
