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
 * Electron prefixes errors thrown by the main process with the channel name. People only need the
 * message.
 */
const REMOTE_ERROR_PREFIX = /^Error invoking remote method '[^']*': (?:Error: )?/

/**
 * Calls the main process, rethrowing its errors with their message alone, or, given `failure`, the
 * error it makes: the main process words its errors in English, while the page's own errors are
 * worded in the person's language.
 */
export function createInvoke<Channels extends ChannelList<Channels>>(
    bridge: ChannelBridge<Channels>,
    failure?: () => Error,
): ChannelBridge<Channels>['invoke'] {
    return async (channel, ...parameters) => {
        try {
            return await bridge.invoke(channel, ...parameters)
        } catch (error) {
            throw failure?.() ?? new Error(error instanceof Error ? error.message.replace(REMOTE_ERROR_PREFIX, '') : String(error))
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
