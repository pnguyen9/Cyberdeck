import { checkAuthorCss, MAXIMUM_CSS_LENGTH, pagesTooLong, RESERVED_STYLE_NAMES, styleClassName, TAG_KEYWORDS, tagText } from '@cyberdeck/core'
import { listText } from '@cyberdeck/stage/listText'
import { computed, ref, watch, type ComputedRef } from 'vue'
import type { DefinitionsDependencies, PlaceOf } from './definitionsDependencies'

/**
 * The styles of the title cards and the classes they are drawn with, which the help on title cards names,
 * with a declaration of the chapter title's style as an example.
 */
export const TITLE_CARD_STYLES = {
    chapterTitle: titleCardStyle(RESERVED_STYLE_NAMES.chapterTitle),
    ending: titleCardStyle(RESERVED_STYLE_NAMES.ending),
    example: tagText(TAG_KEYWORDS.style, `${RESERVED_STYLE_NAMES.chapterTitle} = gold, large, fade-in`),
}

function titleCardStyle(name: string): { name: string, className: string } {
    return { name, className: `.${styleClassName(name)}` }
}

const EXAMPLE_STYLE = 'ghost'

/** The style the help on the CSS takes as an example: the class the CSS gives it, and the tag giving it to text. */
export const CSS_EXAMPLE = {
    className: `.${styleClassName(EXAMPLE_STYLE)}`,
    tag: tagText(TAG_KEYWORDS.style, EXAMPLE_STYLE),
}

/** An example of the CSS a project may hold, shown while the field is empty. */
export const CSS_PLACEHOLDER = [
    `${CSS_EXAMPLE.className} {`,
    '  color: #8af;',
    '  text-shadow: 0 0 6px #8af;',
    '  animation: drift 2s ease-in-out infinite;',
    '}',
    '@keyframes drift {',
    '  50% { opacity: 0.6; }',
    '}',
].join('\n')

/** A page cut before, which the CSS now draws too large for the text box, with where it is. */
export interface PageTooLong {
    documentId: string
    nodeId: string
    place: string
}

/**
 * The CSS of the styles, saved apart from the definitions: checked as it is typed, with the styles it
 * makes, the parts left out and why, and the pages it draws too large for the text box.
 */
export function useStylesCss(dependencies: DefinitionsDependencies, placeOf: ComputedRef<PlaceOf>) {
    const { open, project, documents, act, layout, messages } = dependencies

    const cssDraft = ref(project.value.css)
    const isCssChanged = computed(() => cssDraft.value !== project.value.css)
    const checkedCss = computed(() => checkAuthorCss(cssDraft.value))
    /** How much wider the CSS draws each class: what pages depend on, which changes far less often than the CSS typed. */
    const cssWidths = computed(() => JSON.stringify([...checkedCss.value.widthScales]))
    /** The CSS as pages are measured with: it follows the draft when a class changes size, not at every key. */
    const measuredCss = ref(cssDraft.value)

    watch(cssWidths, () => {
        measuredCss.value = cssDraft.value
    })
    const pagesTooLongForCss = computed(() =>
        pagesTooLong({ ...project.value, css: measuredCss.value }, documents.value, layout).map((page): PageTooLong => ({
            documentId: page.documentId,
            nodeId: page.nodeId,
            place: placeOf.value(page.documentId, page.nodeId),
        })))
    const isCssTooLong = computed(() => cssDraft.value.length > MAXIMUM_CSS_LENGTH)
    const cssTooLongText = computed(() => isCssTooLong.value ? messages().cssTooLong({ maximumLength: MAXIMUM_CSS_LENGTH }) : null)
    const stylesText = computed(() => {
        const classes = checkedCss.value.classes

        return classes.length === 0 ? null : messages().stylesFromCss({ classes: listText(classes, dependencies.locale()) })
    })
    const leftOut = computed(() => checkedCss.value.dropped.map(entry => ({
        text: entry.text,
        reason: dependencies.describeCssReason(entry.why),
    })))
    const tooLongText = computed(() => {
        const count = pagesTooLongForCss.value.length

        return count === 0 ? null : messages().pagesTooLong({ count })
    })

    function editCss(css: string) {
        cssDraft.value = css
    }

    function undoCssChanges() {
        cssDraft.value = project.value.css
    }

    async function saveCss() {
        if (isCssChanged.value && !isCssTooLong.value) {
            const css = cssDraft.value
            const isWhole = checkedCss.value.dropped.length === 0

            await act(() => open.saveCss(css), () => isWhole ? messages().cssSaved : messages().cssSavedWithoutDropped)
        }
    }

    return {
        cssDraft: computed(() => cssDraft.value),
        isCssChanged,
        isCssTooLong,
        cssTooLongText,
        stylesText,
        leftOut,
        pagesTooLong: pagesTooLongForCss,
        tooLongText,
        editCss,
        undoCssChanges,
        saveCss,
    }
}
