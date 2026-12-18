import { inject, provide, readonly, ref, type InjectionKey, type Ref } from 'vue'
import type { Locale } from '../i18n/locale'
import { provideAppLook, type AppLookStore, type ShowLook } from '../look/appLookState'
import type { Scheduler } from '../ports/timers'
import { provideFocusedElement, type FocusedElement } from './focusedElement'
import { provideFullscreen, type FullscreenPort } from './fullscreen'
import { isHosted, type HowItRuns } from '../shared/howItRuns'
import { provideMediaQueries, type MediaQueries } from './mediaQuery'
import { provideObserveSize, type ObserveSize } from './observedSize'
import { keepOffline, SERVICE_WORKER, type WorkersLike } from './offline'
import { providePageKeys, type PageKeys } from './pageKeys'
import { provideSystemFacts, type SystemFacts } from './system'

export { DOWNLOADS_ADDRESS, GUIDE_ADDRESS, LICENSE_ADDRESS, REPOSITORY_ADDRESS } from '@cyberdeck/core/addresses'

/**
 * What the About panel links to:
 * - `project`: the licence, the guide and the repository, for authors;
 * - `downloads`: the latest version to download, for players of a build that does not update itself;
 * - `none`: nothing.
 */
export type AboutLinks = 'project' | 'downloads' | 'none'

/**
 * The links shown, for how the page runs. A web build, online or installed, updates itself, so only
 * the desktop build and the files opened in a browser link to the downloads.
 */
export function aboutLinksOf(links: AboutLinks, how: HowItRuns): AboutLinks {
    return links === 'downloads' && how !== 'desktop' && how !== 'files' ? 'none' : links
}

/** What the application's root reads of the page it runs in: `createBrowserAppPage` in the browser. */
export interface AppPage {
    howItRuns: HowItRuns
    /** Where the application's look is kept, under each of its keys. */
    lookStore: (key: string) => AppLookStore
    /** Gives the page the language its screens speak. */
    showLanguage: (locale: Locale) => void
    /** How the application's look is shown on the page. */
    showLook: ShowLook
    mediaQueries: MediaQueries
    /** The page's service workers. Undefined where the browser has none. */
    serviceWorkers: WorkersLike | undefined
    reload: () => void
    /** Calls back each time the page is shown again. */
    onShown: (callback: () => void) => void
    /** Calls back when the page is being closed. */
    onPageHide: (callback: () => void) => void
    system: SystemFacts
    fullscreen: FullscreenPort
    /** The keys pressed anywhere on the page, for the screens' own shortcuts. */
    keys: PageKeys
    focusedElement: FocusedElement
    /** How the screens follow the size of their elements. */
    observeSize: ObserveSize
}

export interface AppOptions {
    /** `Cyberdeck` or `Datajack`. */
    name: string
    /** The application's version, `__APP_VERSION__`. */
    version: string
    /** Whether the page comes from the development server, whose files change as they are edited: Vite's `import.meta.env.DEV`. */
    isDevelopmentServer: boolean
    page: AppPage
    scheduler: Scheduler
    /**
     * What the About panel links to. Cyberdeck links to the project. Datajack links to the downloads,
     * on the desktop and from files only. A build sold in a store links to `none`.
     */
    aboutLinks: AboutLinks
    /** What keeps the work safe should the browser erase it, in each language: exporting it. */
    keepSafe: Readonly<Record<Locale, string>>
    /**
     * Where its look is kept. The first key holding a look is read. Datajack gives the profile's key,
     * then the device's. Without keys, the look is kept under `<name>:look`.
     */
    lookKeys?: () => readonly string[]
}

/** What the first screen says of the application: its version, how it runs, and a new version once online. */
export interface AboutApp {
    name: string
    version: string
    howItRuns: HowItRuns
    /** What the About panel links to, for how the page runs. */
    aboutLinks: AboutLinks
    keepSafe: Readonly<Record<Locale, string>>
    /** Reloads into the new version waiting. Null while there is none. */
    newVersion: Readonly<Ref<(() => void) | null>>
    /** *Later* was said to the new version: it is offered again on the next visit. */
    isNewVersionPutOff: Readonly<Ref<boolean>>
    /** Says *Later* to the new version. */
    putOffNewVersion: () => void
    /**
     * Offers the new version again, even one put off, and asks the host for a new version now, as when
     * the page is shown again: `newVersion` is set once one is ready. Asks nothing off a web host.
     */
    recheckNewVersion: () => void
}

/** The put-off part of the new version's offer, over `check`, which asks the host for a new version. */
export function createNewVersionPutOff(check: () => void): Pick<AboutApp, 'isNewVersionPutOff' | 'putOffNewVersion' | 'recheckNewVersion'> {
    const isNewVersionPutOff = ref(false)

    return {
        isNewVersionPutOff: readonly(isNewVersionPutOff),
        putOffNewVersion: () => {
            isNewVersionPutOff.value = true
        },
        recheckNewVersion: () => {
            isNewVersionPutOff.value = false
            check()
        },
    }
}

const ABOUT_APP: InjectionKey<AboutApp> = Symbol('about-app')

/**
 * Given once at the application's root. It provides:
 * - the application's version and how the page runs, for its first screen and the
 *   setting of its look;
 * - the application's own look, kept under `<name>:look` or `lookKeys`;
 * - the page's media queries, the system's facts and the full screen;
 * - the keys pressed on the page, the focused element and the sizes of elements, for every screen;
 * - on a web host, the service worker that keeps the application offline and tells of new versions.
 *   There is none on the development server, whose files change as they are edited.
 */
export function provideApp(options: AppOptions): AboutApp {
    const { page } = options
    const how = page.howItRuns
    const newVersion = ref<(() => void) | null>(null)
    let checkNewVersion = () => {}

    if (!options.isDevelopmentServer && isHosted(how) && page.serviceWorkers !== undefined) {
        keepOffline(
            page.serviceWorkers,
            `./${SERVICE_WORKER}`,
            takeOver => {
                newVersion.value = takeOver
            },
            page.reload,
            check => {
                checkNewVersion = check
                page.onShown(check)
            },
        ).catch(() => {
            // A browser refusing service workers (private windows, some settings) still runs the page, online.
        })
    }
    const about: AboutApp = {
        name: options.name,
        version: options.version,
        howItRuns: how,
        aboutLinks: aboutLinksOf(options.aboutLinks, how),
        keepSafe: options.keepSafe,
        newVersion,
        ...createNewVersionPutOff(() => checkNewVersion()),
    }

    provide(ABOUT_APP, about)
    provideMediaQueries(page.mediaQueries)
    provideSystemFacts(page.system)
    provideFullscreen(page.fullscreen)
    providePageKeys(page.keys)
    provideFocusedElement(page.focusedElement)
    provideObserveSize(page.observeSize)
    provideAppLook(
        { lookStore: page.lookStore, showLook: page.showLook, scheduler: options.scheduler, onPageHide: page.onPageHide },
        options.lookKeys ?? `${options.name.toLowerCase()}:look`,
    )
    return about
}

export function useAboutApp(): AboutApp | null {
    return inject(ABOUT_APP, null)
}
