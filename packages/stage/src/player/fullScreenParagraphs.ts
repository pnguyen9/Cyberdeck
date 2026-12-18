import { textRuns, type StyledPart } from '../shared/textRuns'

/** A page of full-screen text: its speaker's name and the looks of their plate, its text and its styles. */
export interface FullScreenTextPage {
    id: string
    speaker: string | null
    speakerClasses?: readonly string[]
    speakerColor?: string | null
    text: string
    styles: readonly StyledPart[]
}

/**
 * The pages of a full screen as paragraphs, one under the other: earlier pages complete, the last
 * one shown up to `visibleLength` characters, as the text box types it.
 */
export function fullScreenParagraphs(pages: readonly FullScreenTextPage[], visibleLength: number) {
    return pages.map((page, index) => ({
        id: page.id,
        speaker: page.speaker,
        speakerClasses: page.speakerClasses ?? [],
        speakerStyle: page.speakerColor == null ? undefined : { color: page.speakerColor },
        runs: textRuns(page.text, index === pages.length - 1 ? visibleLength : page.text.length, page.styles),
    }))
}
