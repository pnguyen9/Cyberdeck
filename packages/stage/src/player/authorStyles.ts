import { checkAuthorCss, type StageCatalog } from '@cyberdeck/core'
import { onScopeDispose, watch } from 'vue'

/** The game's own stylesheet and fonts, given to the page while a story plays. */
export interface AuthorStyles {
    setCss(css: string): void
    /**
     * Reads each font as bytes and gives it to the page, so nothing is loaded from elsewhere. A font
     * that cannot be read leaves its text in another font.
     */
    loadFonts(fonts: StageCatalog['fonts']): Promise<void>
    /** Takes the stylesheet and the fonts away, including fonts that finish loading afterwards. */
    remove(): void
}

/** Gives the page a stylesheet of the game's own, empty until its CSS is set. */
export type AuthorStylesPort = () => AuthorStyles

/**
 * The game's CSS and fonts on the page while the story plays, taken away after. The CSS is checked
 * again here since games are downloaded, and follows the story's changes.
 */
export function useAuthorStyles(port: AuthorStylesPort, css: () => string, fonts: StageCatalog['fonts']): void {
    const styles = port()

    watch(css, value => styles.setCss(checkAuthorCss(value).css), { immediate: true })
    void styles.loadFonts(fonts)
    onScopeDispose(() => styles.remove())
}
