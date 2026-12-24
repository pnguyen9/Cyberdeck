import { shallowRef, watch, type ShallowRef } from 'vue'
import type { DungeonViews } from './dungeonViews'
import type { ViewPart } from './viewSheets'
import type { WalkScene } from './walkScene'

export interface DungeonViewDependencies {
    scene: () => WalkScene
    views: () => DungeonViews
}

/**
 * A view as it shows: its parts at once when its files are loaded, as they are for a view drawn ahead, else once they
 * are, the parts before staying meanwhile. It follows the window's size.
 */
export function useDungeonView({ scene, views }: DungeonViewDependencies): { parts: Readonly<ShallowRef<readonly ViewPart[]>> } {
    const parts = shallowRef<readonly ViewPart[]>([])

    watch(() => ({ shown: scene(), width: views().size().width }), async ({ shown }) => {
        const atOnce = views().partsOf(shown)

        if (atOnce !== null) {
            parts.value = atOnce
            return
        }
        await views().load(shown)

        if (shown === scene()) {
            parts.value = views().partsOf(shown) ?? []
        }
    }, { immediate: true })

    return { parts }
}
