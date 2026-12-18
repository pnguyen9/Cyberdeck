import type { ImportProblem, LeftOutReason, NameKind, PageLayout, StoryWords } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import type { ProjectModel } from '../session/projectModel'
import type { Messages } from '../../i18n/messages'

/** What the Definitions tab works with: the open project, the text box's measures, and its words. */
export interface DefinitionsDependencies extends Pick<ProjectModel, 'open' | 'project' | 'scenes' | 'documents' | 'act'> {
    /** The text box's measures, which pages are cut by. */
    layout: PageLayout
    /** The editor's language, which lists are joined in. */
    locale: () => Locale
    messages: () => Messages['definitions']
    words: () => StoryWords
    describeProblem: (problem: ImportProblem) => string
    /** `Line 4`, before a problem of that line. */
    lineLabel: (line: number) => string
    /** Why a part of the CSS is left out. */
    describeCssReason: (why: LeftOutReason) => string
    /** Said of a name made by use that nothing uses any more. */
    usedNowhere: (kind: NameKind) => string
}

/** Where a node is, worded: `Chapter 2 — The Letter, page 3`; a null node is the document as a whole. */
export type PlaceOf = (documentId: string, nodeId: string | null) => string
