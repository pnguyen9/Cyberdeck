import type { SaveFiles } from '../player/useSaves'

/** Save files as the page's object URLs, which a link downloads. */
export function createBrowserSaveFiles(): SaveFiles {
    return {
        urlOf: json => URL.createObjectURL(new Blob([json], { type: 'application/json' })),
        free: url => URL.revokeObjectURL(url),
    }
}
