import type { ChapterDocument } from '@cyberdeck/core'

/** The words a chapter's or a scene's title is shown with. */
export interface DocumentTitleWords {
    sceneLabel: (title: string) => string
    untitledChapter: string
}

/** A chapter's or a scene's title as the editor shows it: a scene's labelled as one, a chapter without a title named so. */
export function documentTitle(document: Pick<ChapterDocument, 'title'>, isScene: boolean, words: DocumentTitleWords): string {
    return isScene ? words.sceneLabel(document.title ?? '') : document.title ?? words.untitledChapter
}
