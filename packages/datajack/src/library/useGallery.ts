import type { PlayableStory, ProgressData } from '@cyberdeck/core'
import { describeInput, type KeyboardLayout, type Locale } from '@cyberdeck/stage'
import { computed, nextTick, ref } from 'vue'
import type { Messages } from '../i18n/messages'

/** An illustration of the game, open to the player once seen in any playthrough. */
export interface GalleryTile {
    id: string
    name: string
    isSeen: boolean
    /** Where its picture loads from; null for an illustration without a picture. */
    url: string | null
}

/** What the gallery asks of the page: the illustration shown taking the focus, then giving it back. */
export interface GalleryScreen {
    /** Gives the focus to the illustration shown, remembering what had it. */
    focusShown: () => void
    /** Gives the focus back to what had it before the illustration was shown. */
    restoreFocus: () => void
}

/** The gallery's illustration shown, once the view has drawn it, and the element focused on the page. */
export interface GalleryScreenElements {
    shown: () => HTMLElement | null
    focusedElement: () => HTMLElement | null
}

/** Makes the gallery's screen over the view's elements. */
export type GalleryScreenFactory = (elements: GalleryScreenElements) => GalleryScreen

export interface GallerySource {
    story: () => PlayableStory
    progress: () => ProgressData
    /** Leaves the gallery for the library. */
    close: () => void
    messages: () => Messages['gallery']
    /** The screens' language and the player's keyboard, to name the key that closes the gallery. */
    locale: () => Locale
    keyboardLayout: () => KeyboardLayout | null
    screen: GalleryScreen
}

/** The illustrations of a game this profile has seen, one of them shown on the whole screen. The others stay locked. */
export function useGallery(source: GallerySource) {
    const tiles = computed<GalleryTile[]>(() => source.story().project.illustrations.map(illustration => ({
        id: illustration.id,
        name: illustration.name,
        isSeen: source.progress().illustrationIds.includes(illustration.id),
        url: illustration.assetId === null ? null : source.story().assetUrls.get(illustration.assetId) ?? null,
    })))
    /** How many illustrations the player has seen, of all the game's. */
    const seenLine = computed(() => source.messages().seenCount({ seen: tiles.value.filter(tile => tile.isSeen).length, total: tiles.value.length }))
    /** The key that closes the gallery, as the back button shows it. */
    const escapeKey = computed(() => describeInput({ type: 'key', code: 'Escape' }, source.locale(), source.keyboardLayout()))
    /** The illustration shown on the whole screen. Escape or a click goes back to the gallery. */
    const shown = ref<GalleryTile | null>(null)

    /** The illustration shown takes the focus once drawn, and gives it back to its tile when it goes. */
    function show(tile: GalleryTile) {
        shown.value = tile
        void nextTick(source.screen.focusShown)
    }

    function hide() {
        shown.value = null
        source.screen.restoreFocus()
    }

    /** Escape closes the illustration shown, or else the gallery. */
    function pressKey(code: string) {
        if (code !== 'Escape') {
            return
        }

        if (shown.value === null) {
            source.close()
        } else {
            hide()
        }
    }

    return { tiles, seenLine, escapeKey, shown, show, hide, pressKey }
}
