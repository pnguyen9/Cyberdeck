import { afterEach, describe, expect, it } from 'vitest'
import { useMediaQuery, type MediaQueries } from '../src/app/mediaQuery'
import { systemAsksLessMotion } from '../src/settings/lessMotion'
import { inScope, stopScopes } from './effectScopes'

/** Media queries held in memory: each holds as `matching` says, and `change` tells its listeners. */
function fakeMediaQueries(matching: Record<string, boolean>) {
    const lists = new Map<string, EventTarget & { matches: boolean }>()
    const queries: MediaQueries = query => {
        const list = lists.get(query) ?? Object.assign(new EventTarget(), { matches: matching[query] === true })

        lists.set(query, list)
        return list
    }
    const change = (query: string, matches: boolean) => {
        const list = queries(query) as EventTarget & { matches: boolean }

        list.matches = matches
        list.dispatchEvent(Object.assign(new Event('change'), { matches }))
    }

    return { queries, change }
}

describe('media queries', () => {
    afterEach(stopScopes)

    it('follow what the page says as it changes', () => {
        const { queries, change } = fakeMediaQueries({ '(orientation: portrait)': true })
        const isPortrait = inScope(() => useMediaQuery(queries, '(orientation: portrait)'))

        expect(isPortrait.value).toBe(true)
        change('(orientation: portrait)', false)
        expect(isPortrait.value).toBe(false)
    })

    it('hold nothing where the page cannot evaluate them', () => {
        const isPortrait = inScope(() => useMediaQuery(() => undefined, '(orientation: portrait)'))

        expect(isPortrait.value).toBe(false)
        expect(systemAsksLessMotion(() => undefined)).toBe(false)
        expect(systemAsksLessMotion(fakeMediaQueries({ '(prefers-reduced-motion: reduce)': true }).queries)).toBe(true)
    })
})
