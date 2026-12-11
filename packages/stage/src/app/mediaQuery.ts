import { inject, onScopeDispose, provide, ref, type InjectionKey, type Ref } from 'vue'

/**
 * A screen without a mouse, a finger its pointer. `(hover: none)` alone would also hold where there
 * is no pointer at all (a headless browser, a television), which is no phone to turn sideways.
 */
export const TOUCH_SCREEN_QUERY = '(hover: none) and (pointer: coarse)'

/** What a media query tells, now and as it changes. */
export type MediaQuerySource = Pick<MediaQueryList, 'matches' | 'addEventListener' | 'removeEventListener'>

/** Evaluates a media query. Undefined where the page cannot evaluate one. */
export type MediaQueries = (query: string) => MediaQuerySource | undefined

const MEDIA_QUERIES: InjectionKey<MediaQueries> = Symbol('media queries')

/** Given once at the application's root, for every screen below. */
export function provideMediaQueries(queries: MediaQueries) {
    provide(MEDIA_QUERIES, queries)
}

/** The media queries the application's root provides, failing loudly when a screen runs outside it. */
export function useMediaQueries(): MediaQueries {
    const queries = inject(MEDIA_QUERIES)

    if (queries === undefined) {
        throw new Error('No media queries provided: a screen must be inside the application')
    }
    return queries
}

/**
 * Whether a media query holds, followed while the component lives. False where the page cannot
 * evaluate it.
 */
export function useMediaQuery(queries: MediaQueries, query: string): Readonly<Ref<boolean>> {
    const list = queries(query)
    const matches = ref(list?.matches === true)
    const follow = (event: Event) => {
        matches.value = (event as MediaQueryListEvent).matches
    }

    list?.addEventListener('change', follow)
    onScopeDispose(() => list?.removeEventListener('change', follow))
    return matches
}
