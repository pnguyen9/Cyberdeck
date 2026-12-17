import { afterEach, describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { DEFAULT_APP_LOOK, PRESET_LOOKS, type AppLook, type ShownLook } from '../src/look/appLook'
import { createAppLookState, useAppLook, type AppLookSurroundings } from '../src/look/appLookState'
import { createAppLookStore } from '../src/platform/appLookStore'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { memoryStorage } from './memoryStorage'

/** A page held in memory: its storage, the looks it showed, its timers and its closing. */
function fakePage() {
    const storage = memoryStorage()
    const timers = createFakeTimers()
    const pageHidden: Array<() => void> = []
    const shown: ShownLook[] = []
    const surroundings: AppLookSurroundings = {
        lookStore: key => createAppLookStore(() => storage, key),
        showLook: look => shown.push(look),
        scheduler: timers.scheduler,
        onPageHide: callback => pageHidden.push(callback),
    }
    const kept = (key = 'app:look') => createAppLookStore(() => storage, key).read()

    return {
        storage,
        surroundings,
        timers,
        kept,
        lastShown: () => shown.at(-1)?.name,
        hidePage: () => pageHidden.forEach(callback => callback()),
    }
}

const OWN_LOOK: AppLook = { ...PRESET_LOOKS.paper, borderKind: 'dotted' }

describe('the look kept by the application', () => {
    afterEach(stopScopes)

    it('is shown at once, as it was kept', () => {
        const page = fakePage()

        createAppLookStore(() => page.storage, 'app:look').write({ look: PRESET_LOOKS.forest, custom: null })
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        expect(state.look.value).toEqual(PRESET_LOOKS.forest)
        expect(state.preset.value).toBe('forest')
        expect(page.lastShown()).toBe('forest')
    })

    it('is written once the changes rest', async () => {
        const page = fakePage()
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        state.pickPreset('graphite')
        await page.timers.pass(300)
        state.pickPreset('dusk')
        await page.timers.pass(300)
        expect(page.kept().look).toEqual(DEFAULT_APP_LOOK)
        await page.timers.pass(100)
        expect(page.kept().look).toEqual(PRESET_LOOKS.dusk)
        expect(page.lastShown()).toBe('dusk')
    })

    it('is written at once when the page closes while a change waits', async () => {
        const page = fakePage()
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        state.pickPreset('paper')
        await page.timers.pass(0)
        page.hidePage()
        expect(page.kept().look).toEqual(PRESET_LOOKS.paper)
        expect(page.timers.waitingCount()).toBe(0)
    })

    it('keeps a look changed in depth as one\'s own, which a preset taken later brings back', async () => {
        const page = fakePage()
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        state.pickPreset('paper')
        state.change({ borderKind: 'dotted' })
        expect(state.look.value).toEqual(OWN_LOOK)
        expect([state.preset.value, page.lastShown()]).toEqual([null, 'custom'])
        state.pickPreset('dusk')
        expect(state.custom.value).toEqual(OWN_LOOK)
        await page.timers.pass(400)
        expect(page.kept()).toEqual({ look: PRESET_LOOKS.dusk, custom: OWN_LOOK })
        state.pickPreset('custom')
        expect(state.look.value).toEqual(OWN_LOOK)
    })

    it('reads a look of one\'s own kept without its custom copy as the custom look too', () => {
        const page = fakePage()

        createAppLookStore(() => page.storage, 'app:look').write({ look: OWN_LOOK, custom: null })
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        expect(state.custom.value).toEqual(OWN_LOOK)
    })

    it('changes one corner of the gradient', () => {
        const page = fakePage()
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        state.pickPreset('dusk')
        state.changeCorner(2, '#000000')
        expect(state.look.value.corners).toEqual(['#3a1c71', '#d76d77', '#000000', '#ffaf7b'])
        expect(PRESET_LOOKS.dusk.corners[2]).toBe('#283c86')
    })

    it('takes no custom look while there is none', () => {
        const page = fakePage()
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        state.pickPreset('custom')
        expect(state.look.value).toEqual(DEFAULT_APP_LOOK)
        expect(page.timers.waitingCount()).toBe(0)
    })

    it('reads the contrasts again only when asked, to warn of a look that reads too little', () => {
        const page = fakePage()
        const state = inScope(() => createAppLookState(page.surroundings, 'app:look'))

        state.change({ accentColour: '#1a1d24' })
        expect(state.contrasts.value.isTextLow).toBe(false)
        state.refreshContrasts()
        expect(state.contrasts.value).toMatchObject({ isTextLow: true, isBorderLow: true })
    })

    it('is read again and kept under every new key when the keys change', async () => {
        const page = fakePage()
        const keys = ref(['device:look'])

        createAppLookStore(() => page.storage, 'profile:look').write({ look: PRESET_LOOKS.ocean, custom: null })
        const state = inScope(() => createAppLookState(page.surroundings, () => keys.value))

        state.pickPreset('graphite')
        keys.value = ['profile:look', 'device:look']
        expect(page.kept('device:look').look).toEqual(PRESET_LOOKS.ocean)
        expect(state.look.value).toEqual(PRESET_LOOKS.ocean)
        expect(page.lastShown()).toBe('ocean')
        await page.timers.pass(400)
        expect(page.kept('device:look').look).toEqual(PRESET_LOOKS.ocean)
    })

    it('fails loudly when read outside the application', async () => {
        const Screen = defineComponent({
            setup() {
                useAppLook()
                return () => h('div')
            },
        })

        await expect(renderToString(createSSRApp(Screen))).rejects.toThrow('No application look provided')
    })
})
