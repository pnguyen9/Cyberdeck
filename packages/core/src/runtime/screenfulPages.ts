import type { ChapterDocument, StoredPage } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import { pageWithValues, type ValueOf } from '../format/textValues'

/** Every page of the story's chapters and scenes, by identifier. */
export function pagesById(documents: readonly ChapterDocument[]): ReadonlyMap<string, StoredPage> {
    return new Map(documents
        .flatMap(document => flattenStoredNodes(document.nodes))
        .flatMap(node => node.type === 'page' ? [[node.id, node] as const] : []))
}

/**
 * The pages of a screen of full-screen text, by identifier: each as it was shown, with the values it showed then, else
 * as the story has it, its values as they stand. Pages the story does not have any more are left out.
 */
export function screenfulPagesOf(
    pageIds: readonly string[],
    shownPages: ReadonlyMap<string, StoredPage>,
    storyPages: ReadonlyMap<string, StoredPage>,
    valueOf: ValueOf,
): StoredPage[] {
    return pageIds.flatMap(pageId => {
        const shown = shownPages.get(pageId)

        if (shown !== undefined) {
            return [shown]
        }
        const page = storyPages.get(pageId)

        return page === undefined ? [] : [pageWithValues(page, valueOf)]
    })
}
