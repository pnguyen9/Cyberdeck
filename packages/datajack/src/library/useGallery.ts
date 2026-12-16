import type { PlayableStory, ProgressData } from '@cyberdeck/core'
import { computed, ref } from 'vue'

/** An illustration of the game, open to the player once seen in any playthrough. */
export interface GalleryTile {
    id: string
    name: string
    isSeen: boolean
    /** Where its picture loads from; null for an illustration without a picture. */
    url: string | null
}

export interface GallerySource {
    story: () => PlayableStory
    progress: () => ProgressData
    /** Leaves the gallery for the library. */
    close: () => void
}

/** The illustrations of a game this profile has seen, one of them shown on the whole screen. The others stay locked. */
export function useGallery(source: GallerySource) {
    const tiles = computed<GalleryTile[]>(() => source.story().project.illustrations.map(illustration => ({
        id: illustration.id,
        name: illustration.name,
        isSeen: source.progress().illustrationIds.includes(illustration.id),
        url: illustration.assetId === null ? null : source.story().assetUrls.get(illustration.assetId) ?? null,
    })))
    const seenCount = computed(() => tiles.value.filter(tile => tile.isSeen).length)
    /** The illustration shown on the whole screen. Escape or a click goes back to the gallery. */
    const shown = ref<GalleryTile | null>(null)

    function show(tile: GalleryTile) {
        shown.value = tile
    }

    function hide() {
        shown.value = null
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

    return { tiles, seenCount, shown, show, hide, pressKey }
}
