import { shallowRef } from 'vue'
import type { Scheduler } from '../playback/timers'

/** What a key prints, by `KeyboardEvent.code`, on the player's keyboard. */
export type KeyboardLayout = ReadonlyMap<string, string>

/** Reads the keyboard's layout: the Keyboard API of Chromium browsers and Electron (`browserLayoutReader`). */
export interface LayoutReader {
  getLayoutMap(): Promise<KeyboardLayout>
}

const layout = shallowRef<KeyboardLayout | null>(null)

/**
 * Reads the player's keyboard layout, where the browser tells it (`reader`, undefined where it does
 * not), so that default keys and key names follow the letters printed on the keys. Resolves within
 * `timeoutMs` either way: an application awaits it before reading the player's settings, and starts
 * without it if it is slow.
 */
export async function readKeyboardLayout(reader: LayoutReader | undefined, scheduler: Scheduler, timeoutMs = 500): Promise<void> {
  if (reader === undefined) {
    return
  }
  try {
    // An empty map, as some systems give, tells nothing.
    const read = reader.getLayoutMap().then(map => { layout.value = map.size === 0 ? null : map }, () => undefined)
    await Promise.race([read, new Promise<void>(resolve => scheduler.start(resolve, timeoutMs))])
  } catch {
    // The keys stay named and placed as on a US keyboard.
  }
}

/** Sets the layout as if read from the browser; `null` stands for a browser that does not tell it. */
export function setKeyboardLayout(map: KeyboardLayout | null) {
  layout.value = map
}

/** Whether the browser told the player's keyboard layout: keys are then named as printed. Reactive. */
export function knowsKeyboardLayout(): boolean {
  return layout.value !== null
}

/** What the key at `code` prints on the player's keyboard, when known. Reactive: a template using it follows the layout. */
export function printedOn(code: string): string | undefined {
  return layout.value?.get(code)
}

/** The code of the key printing `character` on the player's keyboard, when known. */
export function codePrinting(character: string): string | undefined {
  const map = layout.value
  if (map === null) {
    return undefined
  }
  for (const [code, printed] of map) {
    if (printed === character) {
      return code
    }
  }
  return undefined
}
