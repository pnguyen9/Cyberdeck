/** Written inside a stored text where a page of it ends: a character no text of a story holds, white space to whatever shows the text whole. */
export const PAGE_BREAK = '\f'

/** The text as its author wrote it. */
export function withoutPageBreaks(text: string): string {
    return text.replaceAll(PAGE_BREAK, '')
}

/** Whether a text goes over several pages. */
export function isOverPages(text: string | undefined): boolean {
    return text?.includes(PAGE_BREAK) === true
}

/** The pages of a text whose breaks are marked, in order: the text alone when it has none. */
export function textPages(text: string): string[] {
    return text.split(PAGE_BREAK).map(page => page.trim())
}
