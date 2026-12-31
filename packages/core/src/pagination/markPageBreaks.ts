import { PAGE_BREAK } from '../format/textPages'
import { paginate, type PageLayout } from './paginate'
import { textOfRange } from './textRange'

/** A text said outside the story's own pages (a dungeon's line, a grid's caption), its page breaks marked in it. */
export function withPageBreaks(text: string, layout: PageLayout, locale: string): string {
    const written = text.replaceAll(PAGE_BREAK, ' ')

    return paginate(written, layout, locale).map(range => textOfRange(written, range)).join(PAGE_BREAK)
}
