import { provide, type InjectionKey } from 'vue'
import { injectProvided, INSIDE_APP } from '../shared/provided'

/** The element that has the keyboard focus on the page. Null while none has. */
export type FocusedElement = () => HTMLElement | null

const FOCUSED_ELEMENT: InjectionKey<FocusedElement> = Symbol('focused element')

/** Given once at the application's root, by `provideApp`. */
export function provideFocusedElement(focusedElement: FocusedElement) {
    provide(FOCUSED_ELEMENT, focusedElement)
}

/** The focused element as the application's root reads it, failing loudly when used outside it. */
export function useFocusedElement(): FocusedElement {
    return injectProvided(FOCUSED_ELEMENT, 'focused element', INSIDE_APP)
}
