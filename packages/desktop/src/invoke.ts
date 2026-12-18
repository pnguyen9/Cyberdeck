/**
 * The page's side of the desktop channels, shared by both applications: no Electron in it, only the
 * bridge the preload exposes, typed by the application's list of channels.
 */
/** Each channel's name and how it is called. An interface of the application's channels fits. */
export type ChannelList<Channels> = { [Channel in keyof Channels]: (...parameters: never[]) => unknown }

export interface ChannelBridge<Channels extends ChannelList<Channels>> {
    invoke: <Channel extends keyof Channels & string>(
        channel: Channel,
        ...parameters: Parameters<Channels[Channel]>
    ) => Promise<ReturnType<Channels[Channel]>>
}

/**
 * Calls the main process, throwing the error `failure` makes when a call fails: the main process
 * words its errors in English, while the page's errors are coded and worded in the person's language.
 * The main process's error stays as the `cause`, for developers.
 */
export function createInvoke<Channels extends ChannelList<Channels>>(
    bridge: ChannelBridge<Channels>,
    failure: () => Error,
): ChannelBridge<Channels>['invoke'] {
    return async (channel, ...parameters) => {
        try {
            return await bridge.invoke(channel, ...parameters)
        } catch (error) {
            const coded = failure()

            coded.cause = error
            throw coded
        }
    }
}

/** The value of a document the main process sent as text: null when there is none or it is not JSON. */
export function parseDocument(text: string | null): unknown {
    if (text === null) {
        return null
    }

    try {
        return JSON.parse(text)
    } catch {
        return null
    }
}
