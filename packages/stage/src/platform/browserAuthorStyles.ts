import type { AuthorStylesPort } from '../player/authorStyles'

/** The game's stylesheet adopted by the document, and its fonts added to the document's fonts. */
export const browserAuthorStyles: AuthorStylesPort = () => {
    const sheet = new CSSStyleSheet()

    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    const loadedFonts: FontFace[] = []
    let isRemoved = false

    return {
        setCss: css => sheet.replaceSync(css),
        async loadFonts(fonts) {
            for (const font of fonts) {
                try {
                    const face = new FontFace(font.name, await (await fetch(font.url)).arrayBuffer())

                    await face.load()

                    if (isRemoved) {
                        return
                    }
                    document.fonts.add(face)
                    loadedFonts.push(face)
                } catch {
                    // The text shows in the next font of the CSS, or the text box's.
                }
            }
        },
        remove() {
            isRemoved = true
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter(adopted => adopted !== sheet)
            loadedFonts.forEach(face => document.fonts.delete(face))
        },
    }
}
