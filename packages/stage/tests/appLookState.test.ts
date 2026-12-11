import { afterEach, describe, expect, it } from 'vitest'
import { createAppLookStore, DEFAULT_APP_LOOK, PRESET_LOOKS } from '../src/look/appLook'
import { createAppLookState, type AppLookSurroundings } from '../src/look/appLookState'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { memoryStorage } from './memoryStorage'

/** A page held in memory: its storage, its root element, its timers and its closing. */
function fakePage() {
    const storage = memoryStorage()
    const timers = createFakeTimers()
    const pageHidden: Array<() => void> = []
    const surroundings: AppLookSurroundings = {
        storage: () => storage,
        root: { style: { setProperty: () => {} }, dataset: {} } as unknown as AppLookSurroundings['root'],
        scheduler: timers.scheduler,
        onPageHide: callback => pageHidden.push(callback),
    }
    const kept = () => createAppLookStore(() => storage, 'app:look').read().look

    return { surroundings, timers, kept, hidePage: () => pageHidden.forEach(callback => callback()) }
}

describe('the look kept by the application', () => {
    afterEach(stopScopes)

    it('is written once the changes rest', async () => {
        const page = fakePage()
        const { look } = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        look.value = PRESET_LOOKS.graphite
        await page.timers.pass(300)
        look.value = PRESET_LOOKS.dusk
        await page.timers.pass(300)
        expect(page.kept()).toEqual(DEFAULT_APP_LOOK)
        await page.timers.pass(100)
        expect(page.kept()).toEqual(PRESET_LOOKS.dusk)
    })

    it('is written at once when the page closes while a change waits', async () => {
        const page = fakePage()
        const { look } = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        look.value = PRESET_LOOKS.paper
        await page.timers.pass(0)
        page.hidePage()
        expect(page.kept()).toEqual(PRESET_LOOKS.paper)
        expect(page.timers.waitingCount()).toBe(0)
    })
})
