import { onScopeDispose, provide, shallowRef, watch, type InjectionKey, type Ref, type WatchSource } from 'vue'
import { injectProvided, INSIDE_APP } from '../shared/provided'

/** An element's size in CSS pixels: its border box, as `offsetWidth` and `offsetHeight` give it, and its content box. */
export interface ElementSize {
    width: number
    height: number
    contentWidth: number
    contentHeight: number
}

/**
 * Starts watching an element's size: `onSize` receives it once the element is laid out, then each
 * time it changes. Returns what stops watching.
 */
export type ObserveSize = (element: HTMLElement, onSize: (size: ElementSize) => void) => () => void

const OBSERVE_SIZE: InjectionKey<ObserveSize> = Symbol('observe size')

/** Given once at the application's root, by `provideApp`. */
export function provideObserveSize(observe: ObserveSize) {
    provide(OBSERVE_SIZE, observe)
}

/**
 * The size of the element `element` gives, followed through `observe` until the scope it is called in
 * ends. Null while there is no element. When one element takes another's place, the size stays the
 * old one's until the new one is measured.
 */
export function followSize(observe: ObserveSize, element: WatchSource<HTMLElement | null | undefined>): Readonly<Ref<ElementSize | null>> {
    const size = shallowRef<ElementSize | null>(null)
    let stopObserving = () => {}

    // After rendering, so that an element a template ref holds is in the page.
    watch(element, current => {
        stopObserving()
        stopObserving = () => {}

        if (current == null) {
            size.value = null
        } else {
            stopObserving = observe(current, observed => {
                size.value = observed
            })
        }
    }, { immediate: true, flush: 'post' })
    onScopeDispose(() => stopObserving())
    return size
}

/**
 * The size of the element `element` gives, followed while the component lives, through the observer
 * the application's root provides, failing loudly when used outside it.
 */
export function useObservedSize(element: WatchSource<HTMLElement | null | undefined>): Readonly<Ref<ElementSize | null>> {
    return followSize(useObserveSize(), element)
}

/** The observer the application's root provides, failing loudly when used outside it. */
export function useObserveSize(): ObserveSize {
    return injectProvided(OBSERVE_SIZE, 'size observer', INSIDE_APP)
}
