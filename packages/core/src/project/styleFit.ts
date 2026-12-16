import { firstLanguageOf } from '../format/languages'
import { styleClassName } from '../format/authorCss'
import type { ChapterDocument, ProjectDocument } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import type { PageLayout } from '../pagination/paginate'
import { wrapLines } from '../pagination/wrapLines'
import { possibleValues } from '../format/textValues'
import { measuringValues } from '../pagination/measuringValues'
import { styleWidthScales } from './importEdits'

/**
 * Pages cut before their styles drew text larger, or before a value they show grew longer, which no
 * longer fit the text box: measured as the import would, the whole page as wide as its widest style.
 * Editing or importing them again cuts them anew.
 */
export function pagesTooLong(
    project: ProjectDocument,
    documents: readonly ChapterDocument[],
    layout: PageLayout,
): { documentId: string; nodeId: string }[] {
    const scales = styleWidthScales(project)
    const measureText = measuringValues(layout.measureText, possibleValues(project))
    const stylesById = new Map(project.styles.map(style => [style.id, style]))

    return documents.flatMap(document => flattenStoredNodes(document.nodes).flatMap(node => {
        const styles = node.type === 'page' ? node.styles ?? [] : []

        if (node.type !== 'page' || (styles.length === 0 && !node.text.includes('{'))) {
            return []
        }
        const scale = Math.max(1, ...styles.map(span => scales.get(styleClassName(stylesById.get(span.styleId)?.name ?? '')) ?? 1))
        const language = 'language' in document && typeof document.language === 'string' ? document.language : firstLanguageOf(project)
        const fits = wrapLines(node.text, layout.lineWidth, text => measureText(text) * scale, language).length <= layout.maxLines

        return fits ? [] : [{ documentId: document.id, nodeId: node.id }]
    }))
}
