import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { provideApp, type AboutApp, type AppOptions, type AppPage } from '../src/app/aboutApp'
import type { RegistrationLike, WorkersLike } from '../src/app/offline'
import type { HowItRuns } from '../src/shared/howItRuns'
import { createAppLookStore } from '../src/platform/appLookStore'
import { createFakeTimers } from './fakeTimers'
import { memoryStorage } from './memoryStorage'
import { mountWithoutPage, unmountAll } from './mountWithoutPage'

/** Service workers that register at once and record each script registered and each update asked. */
function spyServiceWorkers() {
    const spied = { registered: [] as string[], updates: 0 }
    const registration: RegistrationLike = Object.assign(new EventTarget(), {
        installing: null,
        waiting: null,
        update: () => {
            spied.updates++
            return Promise.resolve()
        },
    })
    const workers: WorkersLike = Object.assign(new EventTarget(), {
        controller: null,
        register: (scriptUrl: string) => {
            spied.registered.push(scriptUrl)
            return Promise.resolve(registration)
        },
    })

    return { spied, workers }
}

/** A page held in memory, running as `how`: it records the look keys read and calls back when `show` shows it again. */
function fakeAppPage(how: HowItRuns, serviceWorkers: WorkersLike | undefined) {
    const storage = memoryStorage()
    const lookKeysRead: string[] = []
    const shownCallbacks: Array<() => void> = []
    const page: AppPage = {
        howItRuns: how,
        lookStore: (key) => {
            lookKeysRead.push(key)
            return createAppLookStore(() => storage, key)
        },
        showLanguage: () => {},
        showLook: () => {},
        mediaQueries: () => undefined,
        serviceWorkers,
        reload: () => {},
        onShown: callback => shownCallbacks.push(callback),
        onPageHide: () => {},
        system: { operatingSystem: 'other', languages: () => [] },
        fullscreen: {
            isEnabled: false,
            isActive: () => false,
            enter: () => Promise.resolve(),
            exit: () => Promise.resolve(),
            onChange: () => () => {},
            lockLandscape: () => Promise.resolve(),
        },
        keys: { listen: () => () => {} },
        focusedElement: () => null,
        observeSize: () => () => {},
    }

    return { page, lookKeysRead, show: () => shownCallbacks.forEach(callback => callback()) }
}

/** `provideApp` at the root of a mounted application, over `page`. */
function mountApp(page: AppPage, options: Partial<AppOptions> = {}): AboutApp {
    let about: AboutApp | undefined

    mountWithoutPage(defineComponent({
        setup() {
            about = provideApp({
                name: 'Datajack',
                version: '1.2.3',
                isDevelopmentServer: false,
                page,
                scheduler: createFakeTimers().scheduler,
                aboutLinks: 'downloads',
                keepSafe: { en: 'Export it.', fr: 'Exportez-le.' },
                ...options,
            })
            return () => null
        },
    }))

    if (about === undefined) {
        throw new Error('The application was not set up')
    }
    return about
}

/** Lets the service worker's registration settle. */
const settled = () => new Promise(resolve => setTimeout(resolve))

describe('the application provided at the root', () => {
    afterEach(unmountAll)

    it('keeps itself offline on a web host, and asks for a new version when rechecked or shown again', async () => {
        const { spied, workers } = spyServiceWorkers()
        const { page, show } = fakeAppPage('web', workers)
        const about = mountApp(page)

        await settled()
        expect(spied.registered).toEqual(['./sw.js'])
        about.putOffNewVersion()
        about.recheckNewVersion()
        expect(about.isNewVersionPutOff.value).toBe(false)
        expect(spied.updates).toBe(1)
        show()
        expect(spied.updates).toBe(2)
    })

    it('registers no service worker on the development server, off a web host, or without service workers', async () => {
        const { spied, workers } = spyServiceWorkers()

        mountApp(fakeAppPage('installed', workers).page, { isDevelopmentServer: true })
        mountApp(fakeAppPage('desktop', workers).page)
        mountApp(fakeAppPage('files', workers).page)
        const about = mountApp(fakeAppPage('web', undefined).page)

        await settled()
        about.recheckNewVersion()
        expect(spied.registered).toEqual([])
        expect(spied.updates).toBe(0)
    })

    it('tells what it is, with the About links for how the page runs', () => {
        const about = mountApp(fakeAppPage('web', undefined).page)

        expect(about).toMatchObject({ name: 'Datajack', version: '1.2.3', howItRuns: 'web', aboutLinks: 'none' })
        expect(about.newVersion.value).toBe(null)
    })

    it('keeps its look under its own name, unless keys are given', () => {
        const named = fakeAppPage('web', undefined)
        const keyed = fakeAppPage('web', undefined)

        mountApp(named.page)
        mountApp(keyed.page, { lookKeys: () => ['profile:look', 'device:look'] })
        expect(new Set(named.lookKeysRead)).toEqual(new Set(['datajack:look']))
        expect(new Set(keyed.lookKeysRead)).toEqual(new Set(['profile:look', 'device:look']))
    })
})
