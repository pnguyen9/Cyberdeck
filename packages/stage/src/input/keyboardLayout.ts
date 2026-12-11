import { inject, shallowRef, type App, type InjectionKey, type Ref } from 'vue'
import type { Scheduler } from '../playback/timers'

/** What a key prints, by `KeyboardEvent.code`, on the player's keyboard. */
export type KeyboardLayout = ReadonlyMap<string, string>

/** Reads the keyboard's layout: the Keyboard API of Chromium browsers and Electron (`browserLayoutReader`). */
export interface LayoutReader {
    getLayoutMap(): Promise<KeyboardLayout>
}

/**
 * The player's keyboard layout, null where the browser does not tell it: keys are then named and
 * placed as on a US keyboard. Reactive: a layout read late still renames the keys shown.
 */
export type KnownLayout = Readonly<Ref<KeyboardLayout | null>>

/**
 * Reads the player's keyboard layout, where the browser tells it (`reader`, undefined where it does
 * not), so that default keys and key names follow the letters printed on the keys. Resolves within
 * `timeoutMs` either way, with the layout as known then, which a slow read fills in later: an
 * application awaits it before reading the player's settings, and starts without it if it is slow.
 */
export async function readKeyboardLayout(reader: LayoutReader | undefined, scheduler: Scheduler, timeoutMs = 500): Promise<KnownLayout> {
    const layout = shallowRef<KeyboardLayout | null>(null)

    if (reader === undefined) {
        return layout
    }

    try {
        // An empty map, as some systems give, tells nothing.
        const read = reader.getLayoutMap().then(map => { layout.value = map.size === 0 ? null : map }, () => undefined)

        await Promise.race([read, new Promise<void>(resolve => scheduler.start(resolve, timeoutMs))])
    } catch {
    // The keys stay named and placed as on a US keyboard.
    }
    return layout
}

const KEYBOARD_LAYOUT: InjectionKey<KnownLayout> = Symbol('keyboard layout')

/**
 * Gives the layout read to every screen of the application. Installed from the application's
 * `main.ts`: `createApp(App).use(keyboardLayoutPlugin(layout))`.
 */
export function keyboardLayoutPlugin(layout: KnownLayout) {
    return {
        install(app: App) {
            app.provide(KEYBOARD_LAYOUT, layout)
        },
    }
}

/** The layout the application was given, failing loudly outside it. */
export function useKeyboardLayout(): KnownLayout {
    const layout = inject(KEYBOARD_LAYOUT)

    if (layout === undefined) {
        throw new Error('No keyboard layout provided: a screen must be inside the application')
    }
    return layout
}

/** What the key at `code` prints on the player's keyboard, when known. */
export function printedOn(layout: KeyboardLayout | null, code: string): string | undefined {
    return layout?.get(code)
}

/** The code of the key printing `character` on the player's keyboard, when known. */
export function codePrinting(layout: KeyboardLayout | null, character: string): string | undefined {
    if (layout === null) {
        return undefined
    }

    for (const [code, printed] of layout) {
        if (printed === character) {
            return code
        }
    }
    return undefined
}
