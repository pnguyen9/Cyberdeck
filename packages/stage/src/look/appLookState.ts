import { computed, provide, readonly, shallowRef, watch, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { injectProvided, INSIDE_APP } from '../shared/provided'
import type { ScheduledTask, Scheduler } from '../ports/timers'
import { lookContrasts, presetOf, PRESET_LOOKS, shownLook, type AppLook, type Corners, type LookContrasts, type LookPreset, type ShownLook } from './appLook'

/** Shows a look on the page: `createBrowserShowLook` in the browser. */
export type ShowLook = (shown: ShownLook) => void

/** The look chosen, and the last look the person made their own, to come back to after trying a preset. */
export interface KeptLook {
    look: AppLook
    custom: AppLook | null
}

/** A look kept under one key: `createAppLookStore` in the browser. A look that cannot be read reads as the default. */
export interface AppLookStore {
    /** Whether a look is kept under its key, readable or not. */
    isKept: () => boolean
    read: () => KeptLook
    /** Whether the look could be written. */
    write: (kept: KeptLook) => boolean
}

/** The look chosen, the last look made one's own (null before any), which a sixth choice brings back, and the commands changing them. */
export interface AppLookState {
    look: Readonly<Ref<AppLook>>
    custom: Readonly<Ref<AppLook | null>>
    /** The preset the look is, null for a look of one's own. */
    preset: ComputedRef<LookPreset | null>
    /** The look's contrasts as `refreshContrasts` last read them. */
    contrasts: Readonly<Ref<LookContrasts>>
    change: (fields: Partial<AppLook>) => void
    /** Changes one of the gradient's corners: top left, top right, bottom left, bottom right. */
    changeCorner: (index: number, colour: string) => void
    /** Takes a preset, or the last look of one's own (nothing while there is none). */
    pickPreset: (preset: LookPreset | 'custom') => void
    /** Reads the contrasts again, once a colour is chosen rather than at each key typed or step of the picker dragged. */
    refreshContrasts: () => void
}

const APP_LOOK: InjectionKey<AppLookState> = Symbol('app look')

/** How long the look rests before it is written down: a colour dragged in the picker changes it at every step. */
const WRITE_DELAY_MILLISECONDS = 400

/** Where the look is kept and shown, and the page's events its writing follows. */
export interface AppLookSurroundings {
    /** Where the look is kept under each of its keys. */
    lookStore: (key: string) => AppLookStore
    showLook: ShowLook
    scheduler: Scheduler
    /** Calls back when the page is being closed. */
    onPageHide: (callback: () => void) => void
}

/** The look kept under the first of `keys` holding one, and the look of one's own: the look itself when it is no preset. */
function readFirstKept(lookStore: (key: string) => AppLookStore, keys: readonly string[]): KeptLook {
    const key = keys.find(candidate => lookStore(candidate).isKept())
    const kept = lookStore(key ?? keys[0] ?? '').read()

    return { look: kept.look, custom: kept.custom ?? (presetOf(kept.look) === null ? kept.look : null) }
}

/**
 * The application's look, read from storage under the first of `keys` holding one (the default
 * without any), shown at once and again with each change (a new object each time: it is never
 * changed in place), and kept under every one of `keys`. When `keys` change, as when Datajack
 * switches profile, the look is read again from the new ones and written under all of them.
 */
export function createAppLookState(
    { lookStore, showLook, scheduler, onPageHide }: AppLookSurroundings,
    keys: string | (() => readonly string[]),
): AppLookState {
    const keysNow = typeof keys === 'string' ? () => [keys] : keys
    let writtenTo = keysNow()
    const kept = readFirstKept(lookStore, writtenTo)
    const look = shallowRef<AppLook>(kept.look)
    const custom = shallowRef<AppLook | null>(kept.custom)
    const contrasts = shallowRef(lookContrasts(kept.look))
    let writeTimer: ScheduledTask | undefined
    const write = () => {
        writeTimer?.cancel()
        writeTimer = undefined
        writtenTo.forEach(key => lookStore(key).write({ look: look.value, custom: custom.value }))
    }
    const writeIfWaiting = () => {
        if (writeTimer !== undefined) {
            write()
        }
    }
    const show = (next: AppLook) => {
        const shown = shownLook(next)

        showLook(shown)
        return shown.name
    }
    const set = (next: AppLook) => {
        look.value = next

        if (show(next) === 'custom') {
            custom.value = next
        }
        writeTimer?.cancel()
        writeTimer = scheduler.start(write, WRITE_DELAY_MILLISECONDS)
    }

    show(look.value)
    watch(() => keysNow().join('\n'), () => {
        writeIfWaiting()
        writtenTo = keysNow()
        const next = readFirstKept(lookStore, writtenTo)

        custom.value = next.custom
        look.value = next.look
        show(next.look)
        // Kept under every new key at once: a profile that took the device's keeps it, the device shows the last profile's.
        write()
    }, { flush: 'sync' })
    // Closing the page as a change waits still keeps it.
    onPageHide(writeIfWaiting)
    return {
        look: readonly(look),
        custom: readonly(custom),
        preset: computed(() => presetOf(look.value)),
        contrasts: readonly(contrasts),
        change: fields => set({ ...look.value, ...fields }),
        changeCorner: (index, colour) => {
            const corners = [...look.value.corners]

            corners[index] = colour
            set({ ...look.value, corners: corners as unknown as Corners })
        },
        pickPreset: preset => {
            const picked = preset === 'custom' ? custom.value : PRESET_LOOKS[preset]

            if (picked !== null) {
                set(picked)
            }
        },
        refreshContrasts: () => {
            contrasts.value = lookContrasts(look.value)
        },
    }
}

/** The application's look, as `createAppLookState` keeps it, offered to every screen below. Given once at the application's root, by `provideApp`. */
export function provideAppLook(surroundings: AppLookSurroundings, keys: string | (() => readonly string[])): AppLookState {
    const state = createAppLookState(surroundings, keys)

    provide(APP_LOOK, state)
    return state
}

/** The application's look as its root provided it, failing loudly when used outside it. */
export function useAppLook(): AppLookState {
    return injectProvided(APP_LOOK, 'application look', INSIDE_APP)
}
