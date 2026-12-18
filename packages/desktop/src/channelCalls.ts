import { areChannelArguments } from './channelArguments.js'

/**
 * The rules a call from the page passes before a channel's handler runs, apart from Electron: only the
 * application's page may call, with plain arguments, and folders reach the disk only when the user
 * picked them in the system dialog.
 */

export interface PickedFolders {
    /** Remembers a folder the user picked in the system dialog. */
    add: (folder: string) => void
    /** The folder, when the user picked it; throws otherwise. */
    checked: (folder: string) => string
}

export function createPickedFolders(): PickedFolders {
    const folders = new Set<string>()

    return {
        add: folder => {
            folders.add(folder)
        },
        checked: folder => {
            if (!folders.has(folder)) {
                throw new Error('This folder was not picked in the system dialog')
            }
            return folder
        },
    }
}

export interface ChannelCall {
    channel: string
    /** The origin of the frame that called; undefined when Electron does not know it. */
    origin: string | undefined
    parameters: readonly unknown[]
    /** The handler's `length`: the event, then its parameters. */
    arity: number
}

/**
 * Throws unless the call comes from the page at `pageOrigin` with the arguments its handler takes. The
 * count of arguments comes from the handler's `length`, which leaves out a parameter with a default
 * and a rest parameter: channel handlers declare neither.
 */
export function checkCall(call: ChannelCall, pageOrigin: string): void {
    if (call.origin !== pageOrigin) {
        throw new Error('Only the application page may call the desktop')
    }

    if (!areChannelArguments(call.parameters, call.arity)) {
        throw new Error(`Invalid arguments for ${call.channel}`)
    }
}
