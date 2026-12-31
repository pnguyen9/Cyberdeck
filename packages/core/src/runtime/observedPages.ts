import type { StoredPage } from '../format/storyFormat'

/** The pages of a text said outside the story's own, narrations under the identifier given, the later ones numbered after it. */
export function pagesSaying(texts: readonly string[], id: string): StoredPage[] {
    return texts.map((text, index) => ({
        type: 'page',
        id: index === 0 ? id : `${id}:${String(index)}`,
        kind: 'narration',
        speakerId: null,
        text,
        commandsBefore: [],
        inlineCommands: [],
    }))
}

/**
 * The identifier of the page a line of a dungeon is said on: that of the observation or the walk, then the place, so that
 * each place's line is a page of its own.
 */
export function linePageId(nodeId: string, place: string): string {
    return `${nodeId}:${place}`
}

/** The node a page stands at: itself, or for a text said over pages of its own, the observation, the walk or the grid saying it. */
export function nodeIdOfPage(pageId: string): string {
    const colon = pageId.indexOf(':')

    return colon === -1 ? pageId : pageId.slice(0, colon)
}
