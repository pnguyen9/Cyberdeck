/**
 * The bridge a desktop shell's preload script exposed on the page's window under that name. Undefined
 * when the page runs in a browser.
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the bridge's type is the preload script's word, which the page cannot check
export function desktopBridgeAt<Bridge extends object>(name: string): Bridge | undefined {
    const exposed: unknown = Reflect.get(window, name)

    return typeof exposed === 'object' && exposed !== null ? exposed as Bridge : undefined
}
