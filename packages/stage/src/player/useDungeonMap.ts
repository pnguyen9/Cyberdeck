import { computed, type ComputedRef } from 'vue'
import { mapSquares, placeNameOf, type GaugePlace, type ProjectDocument } from '@cyberdeck/core'
import { scrollingKeyUse } from '../app/useDialogFocus'
import type { Messages } from '../i18n/messages'
import type { KeyUse } from '../input/keyUse'
import type { Walking } from './walkScene'
import { CORNER_MAP_WINDOW, dungeonMapDrawing, FULL_MAP_WINDOW, sidesOfParty, type DungeonMapDrawing } from './dungeonMapDrawing'

export type DungeonMapMessages = Pick<Messages['player'], 'dungeonMapFacing' | 'dungeonMapWays' | 'compassPoint' | 'doorToward'>

export interface DungeonMapDependencies {
    /** The dungeon walked and where the party stands, during a walk. Null at any other stop. */
    walking: () => Pick<Walking, 'dungeon' | 'party'> | null
    /** The project as it is played, in the language played (`projectIn`): the dungeon's name in its words. */
    project: () => ProjectDocument
    messages: () => DungeonMapMessages
    /** The ways on, listed as the player's language lists names. */
    list: (items: readonly string[]) => string
}

export interface DungeonMap {
    /** The full-screen map, opened during a walk by the Map button, its key or the corner map. Null when no walk is shown. */
    readonly full: ComputedRef<DungeonMapDrawing | null>
    /** The small map following the party in a corner of the stage, when the dungeon asks for one. */
    readonly corner: ComputedRef<{ drawing: DungeonMapDrawing; place: GaugePlace } | null>
    /** The name of the dungeon the full map shows, `named` in the language played: the floor, the place. Empty when no walk is shown. */
    readonly placeName: ComputedRef<string>
    /** The map in words, shown under it and told to screen readers: the way the party faces, and the ways on around it. */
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
        placeName: computed(() => shown.value === null ? '' : placeNameOf(shown.value.dungeon, undefined, dependencies.project())),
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
                messages.dungeonMapFacing({ facing: map.party.facing }),
                messages.dungeonMapWays({ count: ways.length, ways: dependencies.list(ways) }),
            ].join(' ')
        }),
        pressKey: scrollingKeyUse,
    }
}
