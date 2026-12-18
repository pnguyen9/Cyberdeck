import type { ChapterDocument } from '@cyberdeck/core'
import type { Messages } from '../../i18n/messages'

/** The words a chapter's or a scene's title is shown with. */
export type DocumentTitleWords = Pick<Messages['common'], 'sceneLabel' | 'untitledChapter'>

/** A chapter's or a scene's title as the editor shows it: a scene's labelled as one, a chapter without a title named so. */
export function documentTitle(document: Pick<ChapterDocument, 'title'>, isScene: boolean, words: DocumentTitleWords): string {
    return isScene ? words.sceneLabel({ title: document.title ?? '' }) : document.title ?? words.untitledChapter
}
