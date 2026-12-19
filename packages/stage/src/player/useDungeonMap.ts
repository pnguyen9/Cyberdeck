import { computed, type ComputedRef } from 'vue'
import { mapSquares, squarePlaceText, type GaugePlace } from '@cyberdeck/core'
import { scrollingKeyUse } from '../app/useDialogFocus'
import type { Messages } from '../i18n/messages'
import type { KeyUse } from '../input/keyUse'
import type { Walking } from './useWalk'
import { CORNER_MAP_WINDOW, dungeonMapDrawing, FULL_MAP_WINDOW, sidesOfParty, type DungeonMapDrawing } from './dungeonMapDrawing'

export type DungeonMapMessages = Pick<Messages['player'], 'dungeonMapWhere' | 'dungeonMapWays' | 'compassPoint' | 'doorToward'>

export interface DungeonMapDependencies {
    /** The dungeon walked and where the party stands, during a walk. Null at any other stop. */
    walking: () => Pick<Walking, 'dungeon' | 'party'> | null
    messages: () => DungeonMapMessages
    /** The ways on, listed as the player's language lists names. */
    list: (items: readonly string[]) => string
}

export interface DungeonMap {
    /** The full-screen map the Map button opens during a walk. Null when no walk is shown. */
    readonly full: ComputedRef<DungeonMapDrawing | null>
    /** The small map following the party in a corner of the stage, when the dungeon asks for one. */
    readonly corner: ComputedRef<{ drawing: DungeonMapDrawing; place: GaugePlace } | null>
    /** The map in words, for screen readers: where the party stands, the way it faces, and the ways on around it. */
    readonly summary: ComputedRef<string>
    /** Nothing on the map is a control: the keys are the player's, Escape and the Map key closing it. */
    pressKey: (code: string) => KeyUse
}

/** The dungeon map of a walk: the squares seen from above, centred on the party and cropped, and the same in words. */
export function useDungeonMap(dependencies: DungeonMapDependencies): DungeonMap {
    const shown = computed(() => {
        const walking = dependencies.walking()

        return walking === null ? null : { ...walking, squares: mapSquares(walking.dungeon, walking.party) }
    })

    return {
        full: computed(() => shown.value === null ? null : dungeonMapDrawing(shown.value.dungeon, shown.value.party, shown.value.squares, FULL_MAP_WINDOW)),
        corner: computed(() => {
            const place = shown.value?.dungeon.mapCorner

            return shown.value === null || place === undefined
                ? null
                : { drawing: dungeonMapDrawing(shown.value.dungeon, shown.value.party, shown.value.squares, CORNER_MAP_WINDOW), place }
        }),
        summary: computed(() => {
            const map = shown.value

            if (map === null) {
                return ''
            }
            const messages = dependencies.messages()
            const ways = sidesOfParty(map.squares, map.party).flatMap(side => {
                if (side.kind === 'blocked') {
                    return []
                }
                return [side.kind === 'door' ? messages.doorToward({ facing: side.facing }) : messages.compassPoint({ facing: side.facing })]
            })

            return [
                messages.dungeonMapWhere({ square: squarePlaceText(map.party.square), facing: map.party.facing }),
                messages.dungeonMapWays({ count: ways.length, ways: dependencies.list(ways) }),
            ].join(' ')
        }),
        pressKey: scrollingKeyUse,
    }
}
