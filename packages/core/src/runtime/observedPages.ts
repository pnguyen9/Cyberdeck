import type { StoredGrid, StoredPage, StoredWalk } from '../format/storyFormat'
import { textPages } from '../format/textPages'

/** What shows the last page of a text once the others are read: the grid it is the sentence of, or the walk whose box says it. */
export type TextClosing =
    | { type: 'grid'; grid: StoredGrid }
    | { type: 'walk'; walk: StoredWalk; line: string }

/**
 * What is left of a text said over several pages after the one shown: its other pages, then what shows the last of it.
 * Values are filled in, and the closing worked out, as each is reached.
 */
export interface TextAhead {
    pages: readonly StoredPage[]
    closing?: TextClosing
}

/** Comes before the number of a text's later pages in their identifiers. */
const PAGE_MARK = '#'

/** The pages of a text said outside the story's own, narrations under the identifier given, the later ones numbered after it. */
export function pagesSaying(texts: readonly string[], id: string): StoredPage[] {
    return texts.map((text, index) => ({
        type: 'page',
        id: index === 0 ? id : `${id}${PAGE_MARK}${String(index)}`,
        kind: 'narration',
        speakerId: null,
        text,
        commandsBefore: [],
        inlineCommands: [],
    }))
}

/** A text longer than a page, `closingWith` giving what shows the last of it. Null for a text of one page or none. */
export function textBefore(text: string | undefined, id: string, closingWith: (last: string) => TextClosing): TextAhead | null {
    const texts = text === undefined ? [] : textPages(text)
    const last = texts.pop()

    return last === undefined || texts.length === 0 ? null : { pages: pagesSaying(texts, id), closing: closingWith(last) }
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
    return pageId.split(/[:#]/, 1)[0] ?? pageId
}

/** The stage, its full-screen text without the pages of the text said last on it when `nodeId` says it: the same stage when another does. */
export function withoutTextOf<Stage extends { screenfulPageIds: readonly string[] }>(nodeId: string | undefined, stage: Stage): Stage {
    const pageIds = stage.screenfulPageIds
    const last = pageIds.at(-1)

    if (last === undefined || nodeIdOfPage(last) !== nodeId) {
        return stage
    }
    const firstPageId = last.split(PAGE_MARK, 1)[0] ?? last

    // A text begun on a screen since filled has its later pages alone on this one.
    return { ...stage, screenfulPageIds: pageIds.slice(0, Math.max(0, pageIds.lastIndexOf(firstPageId))) }
}
