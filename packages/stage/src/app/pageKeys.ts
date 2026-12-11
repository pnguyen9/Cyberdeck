import { inject, onScopeDispose, provide, type InjectionKey } from 'vue'

/** When a listener hears a key: `beforePage` hears it before anything on the page sees it, and may keep it from them. */
export interface PageKeyOptions {
    beforePage?: boolean
}

/** The keys pressed anywhere on the page. */
export interface PageKeys {
    /** Hands each key pressed anywhere on the page to `press`. Returns what stops it. */
    listen: (press: (event: KeyboardEvent) => void, options?: PageKeyOptions) => () => void
}

const PAGE_KEYS: InjectionKey<PageKeys> = Symbol('page keys')

/** Given once at the application's root, by `provideApp`. */
export function providePageKeys(keys: PageKeys) {
    provide(PAGE_KEYS, keys)
}

/** Hands each key pressed anywhere on the page to `press` until the scope it is called in ends. */
export function listenToPageKeys(keys: PageKeys, press: (event: KeyboardEvent) => void, options?: PageKeyOptions): void {
    onScopeDispose(keys.listen(press, options))
}

/**
 * Hands each key pressed anywhere on the page to `press` while the component lives, through the keys
 * the application's root provides, failing loudly when used outside it.
 */
export function usePageKeys(press: (event: KeyboardEvent) => void, options?: PageKeyOptions): void {
    const keys = inject(PAGE_KEYS)

    if (keys === undefined) {
        throw new Error('No page keys provided: a screen must be inside the application')
    }
    listenToPageKeys(keys, press, options)
}
