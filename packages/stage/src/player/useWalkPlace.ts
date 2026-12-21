import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { placeNameOf, WALK_FACINGS, type ProjectDocument, type WalkFacing } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { Walking } from './walkScene'

export type WalkPlaceMessages = Pick<Messages['player'], 'compassPoints' | 'walkPlace'>

export interface WalkPlaceDependencies {
    /** The dungeon walked and where the party stands, during a walk and the scenes it plays. Null outside a walk. */
    walking: () => Pick<Walking, 'dungeon' | 'party'> | null
    /** Whether the walk waits for a move, as against a scene it plays: back at the walk, the place is told again. */
    isAtWalk: () => boolean
    /** The project as it is played, in the language played (`projectIn`). */
    project: () => ProjectDocument
    /** With less motion, the needle snaps to the way faced. */
    lessMotion: () => boolean
    messages: () => WalkPlaceMessages
}

/** A point of the compass rose: its letter, where it stands in the rose's 100 × 100 box, and whether the party faces it. */
export interface CompassPoint {
    facing: WalkFacing
    letter: string
    x: number
    y: number
    isFaced: boolean
}

/** The panel over a walk's message box: the place's name, and the compass showing the way the party faces. */
export interface WalkPlaceShown {
    name: string
    points: readonly CompassPoint[]
    /** The needle's turn from north, clockwise, in degrees: counted on from turn to turn, so that it always swings the short way. */
    needleDegrees: number
    /** The needle swings to its new way, else it snaps. */
    swings: boolean
}

export interface WalkPlace {
    /** The panel's name and compass during a walk. Null at any other stop. */
    readonly shown: ComputedRef<WalkPlaceShown | null>
    /** For screen readers, after the move that brought the party there: the place's name when it changed, else nothing. */
    readonly news: Readonly<Ref<string>>
}

/** How far from the rose's centre its letters stand, in a 100 × 100 box: inside its ring, whose radius is 47. */
const LETTER_RADIUS = 32
const QUARTER = 90

/** Where a point's letter stands, north at the top, turning right. */
function pointPlace(facing: WalkFacing): { x: number; y: number } {
    const radians = WALK_FACINGS.indexOf(facing) * QUARTER * Math.PI / 180

    return { x: 50 + LETTER_RADIUS * Math.sin(radians), y: 50 - LETTER_RADIUS * Math.cos(radians) }
}

/** The needle's next turn: from where it points, the short way round to the way faced. */
export function needleTurn(fromDegrees: number, facing: WalkFacing): number {
    const target = WALK_FACINGS.indexOf(facing) * QUARTER
    const shortest = ((target - fromDegrees) % 360 + 540) % 360 - 180

    return fromDegrees + shortest
}

/**
 * Where the party walks, as the panel over the message box shows it: the place's name (`placeNameOf`, in the language
 * played) and a compass whose needle swings with each quarter turn; the name told to screen readers when a move brings
 * the party somewhere named otherwise, or as a walk shows.
 */
export function useWalkPlace(dependencies: WalkPlaceDependencies): WalkPlace {
    const name = computed(() => {
        const walking = dependencies.walking()

        return walking === null ? null : placeNameOf(walking.dungeon, walking.party.area, dependencies.project())
    })
    const facing = computed(() => dependencies.walking()?.party.facing ?? null)
    const needleDegrees = ref(0)
    const news = ref('')
    let heardName: string | null = null

    watch(facing, faced => {
        if (faced !== null) {
            needleDegrees.value = needleTurn(needleDegrees.value, faced)
        }
    }, { immediate: true, flush: 'sync' })
    watch([() => dependencies.walking()?.party, dependencies.isAtWalk], () => {
        const now = dependencies.isAtWalk() ? name.value : null

        news.value = now !== null && now !== heardName ? dependencies.messages().walkPlace({ place: now }) : ''
        heardName = now
    }, { immediate: true, flush: 'sync' })

    const shown = computed((): WalkPlaceShown | null => {
        const letters = dependencies.messages().compassPoints

        return name.value === null || facing.value === null ? null : {
            name: name.value,
            points: WALK_FACINGS.map(point => ({ facing: point, letter: letters[point], ...pointPlace(point), isFaced: point === facing.value })),
            needleDegrees: needleDegrees.value,
            swings: !dependencies.lessMotion(),
        }
    })

    return { shown, news }
}
