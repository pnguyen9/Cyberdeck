/**
 * The identifier of the page an `[observe]` says a line on: the observation's own, then the place observed, so that
 * each place's line is a page of its own.
 */
export function observedPageId(observeId: string, place: string): string {
    return `${observeId}:${place}`
}

/** The node a page stands at: itself, or for a line an `[observe]` says, the observation. */
export function nodeIdOfPage(pageId: string): string {
    const colon = pageId.indexOf(':')

    return colon === -1 ? pageId : pageId.slice(0, colon)
}
