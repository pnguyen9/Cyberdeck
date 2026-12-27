import {
    BACKDROP_PIECE,
    fadingLight,
    isLockedDoor,
    mirroredPieceName,
    moveParty,
    squarePlaceText,
    viewOf,
    WALK_FACINGS,
    wallPieceName,
    type DungeonWalkState,
    type StoredCondition,
    type StoredDungeon,
    type WalkCommand,
    type WalkFacing,
} from '@cyberdeck/core'
import { viewLayers, viewReader, type ViewLayer } from './wallView'
import type { FloorPlace } from './floorPicture'
import { fallAlong, fallBesideWall, floorFalloff, laneFalls, sideFalloff, type Falloff, type LaneFall, type SquareFall, type SquareFloor } from './lightFall'
import { slotSketch, standingBox, type SketchShape, type StandingBox } from './wallSketch'

/** A dungeon walked, where the party stands in it, and how far it sees (`dungeonSightReach`). */
export interface Walking {
    dungeon: StoredDungeon
    party: DungeonWalkState
    /** The whole squares the party sees past its own. */
    sight: number
    /** How much light reaches the square after those in sight, from 0 to under 1. */
    sightFraction: number
}

/** The files a view is drawn from: the author's drawn views, the pieces of a wall set, the pictures standing in squares. */
export interface WalkPictures {
    /** The file of a background, a view the author drew. */
    background: (backgroundId: string) => string | null
    /** The file of a character's picture of that name: a wall set's piece, or the one picture of what stands in a square. */
    picture: (characterId: string, name: string) => string | null
    characterName: (characterId: string) => string
}

/** The picture a character standing in a square shows: the one a file named like the character alone goes to. */
const STANDING_PICTURE = 'normal'

/** How many squares on the view is composed of: those in sight, and the square after them while any light reaches it. */
export function drawnSight({ sight, sightFraction }: Pick<Walking, 'sight' | 'sightFraction'>): number {
    return fadingLight(sightFraction) > 0 ? sight + 1 : sight
}

/** The square a layer stands in, counted from the party's: a wall facing the party ends the square before its own. */
function squareOf(layer: ViewLayer): number {
    if (layer.type === 'object') {
        return layer.depth
    }
    return layer.slot.face === 'front' ? layer.slot.depth - 1 : layer.slot.depth
}

/**
 * A layer of the view as drawn: a piece of the wall set (flipped when it is the other side's piece mirrored), the
 * engine's sketch of the pieces the set lacks, or a picture standing in a square, its name on a plate while it has
 * no file, or lying on the square's floor. `light` is 1 for a layer in sight, less for one in the square past sight that a little light reaches;
 * a wall along a lane, or a picture on the floor, takes `falloff` in its place where the light falls off along it.
 */
export type DrawnLayer = { id: string; light: number } & (
    | { kind: 'piece'; url: string; isMirrored: boolean; falloff?: Falloff }
    | { kind: 'sketch'; shapes: SketchShape[]; falloff?: Falloff }
    | { kind: 'standing'; url: string | null; name: string; box: StandingBox }
    | { kind: 'floor'; url: string; place: FloorPlace; falloff?: Falloff }
)

/** What the view shows from a square and facing: the author's drawn view, else the view composed of pieces. */
export interface WalkScene {
    /** The same for the same square, facing, doors opened, sight and light past it: the view drawn anew when it changes. */
    key: string
    /** The author's drawn view, `[view: …]`, which takes the place of everything else. */
    pictureUrl: string | null
    /** The wall set's backdrop, the floor and ceiling; null for the engine's. */
    backdropUrl: string | null
    layers: DrawnLayer[]
    /**
     * How deep the dark the view sinks into at a sight of 0, the walls around the party dimly made out: 1 with no light
     * at all, less as light reaches the party's own square; 0 while the party sees past its own square.
     */
    darkness: number
    /**
     * How the light falls off to black along each lane, in a dungeon whose sight is a counter's count, such as a candle's. Null where
     * the sight is a written number, the backdrop going on to its horizon, and under the author's drawn view.
     */
    lightFall: readonly LaneFall[] | null
}

/** A piece of the wall set by name, or the other side's mirrored; null when the set holds neither, or there is no set. */
function pieceOf(dungeon: StoredDungeon, name: string, pictures: WalkPictures): { url: string; isMirrored: boolean } | null {
    if (dungeon.wallSetId === undefined) {
        return null
    }
    const own = pictures.picture(dungeon.wallSetId, name)
    const mirroredName = mirroredPieceName(name)
    const mirrored = own === null && mirroredName !== name ? pictures.picture(dungeon.wallSetId, mirroredName) : null

    return own !== null ? { url: own, isMirrored: false } : mirrored !== null ? { url: mirrored, isMirrored: true } : null
}

/** The light a composed view is drawn by: how much reaches the square after the `sight` whole ones, and how it falls off. */
interface LightShown {
    sight: number
    light: number
    falls: readonly LaneFall[] | null
}

/** Every layer lit. */
const LIT: LightShown = { sight: 0, light: 1, falls: null }

/** Whether two walls take the same shade, or both none. */
export function isSameFalloff(first: Falloff | undefined, second: Falloff | undefined): boolean {
    return first === second || (first !== undefined && second !== undefined && first.axis === second.axis && first.reach === second.reach
        && first.stops.every(({ at, light }, stop) => second.stops[stop]?.at === at && second.stops[stop].light === light))
}

/** What each lane shows of the floor of a square: a wall across the party's own lane hides the squares behind it. */
function floorReader({ dungeon, party }: Walking): (square: number, lane: number) => SquareFloor {
    const { kindAt } = viewReader(dungeon, party)
    const isHidden = (square: number, lane: number) => lane === 0
        ? Array.from({ length: square }, (_, index) => index + 1).some(depth => kindAt(depth, 0) !== 'open')
        : kindAt(square, lane) !== 'open'

    return (square, lane) => isHidden(square, lane) ? 'hidden' : kindAt(square + 1, lane) === 'open' ? 'goesOn' : 'endsAtWall'
}

/** The light falling off over a square, undefined where it stays level. */
const fallingOver = (fall: readonly SquareFall[], square: number) =>
    fall.find(candidate => candidate.square === square && candidate.near !== candidate.far)

/**
 * The layers of the composed view (`viewLayers`), each piece from the wall set when it holds it, else sketched;
 * sketches side by side and as lit drawn as one. The layers of the square past sight take the light reaching it, and
 * the walls along the lanes and the pictures on the floor the light falling off along them (`falls`). A picture lying on the floor keeps its north to
 * the map's as the party, looking the way `facing` says, turns around it.
 */
export function composedLayers(
    dungeon: StoredDungeon,
    facing: WalkFacing,
    layers: readonly ViewLayer[],
    pictures: WalkPictures,
    { sight, light: lightPast, falls }: LightShown = LIT,
): DrawnLayer[] {
    const drawn: DrawnLayer[] = []

    for (const layer of layers) {
        const square = squareOf(layer)
        const light = square === sight ? lightPast : 1

        if (layer.type === 'object') {
            const id = `standing ${String(layer.depth)} ${String(layer.lane)}`
            const url = pictures.picture(layer.characterId, STANDING_PICTURE)
            const name = pictures.characterName(layer.characterId)

            if (layer.isOnFloor && url !== null) {
                const place = { depth: layer.depth, lane: layer.lane, quarterTurns: WALK_FACINGS.indexOf(facing) }
                const fall = fallAlong(falls ?? [], layer.lane)
                const isFalling = fallingOver(fall, square) !== undefined

                drawn.push({ id, light, kind: 'floor', url, place, ...isFalling ? { falloff: floorFalloff(fall) } : {} })
                continue
            }
            drawn.push({ id, light, kind: 'standing', url, name, box: standingBox(layer.depth, layer.lane) })
            continue
        }
        const name = wallPieceName(layer.slot)
        const piece = pieceOf(dungeon, name, pictures)
        const last = drawn.at(-1)
        const falling = layer.slot.face === 'side' ? fallingOver(fallBesideWall(falls ?? [], layer.slot.lane), square) : undefined
        const falloff = falling === undefined ? {} : { falloff: sideFalloff(falling, layer.slot.lane) }

        if (piece !== null) {
            drawn.push({ id: name, light, kind: 'piece', ...piece, ...falloff })
        } else if (last?.kind === 'sketch' && last.light === light && isSameFalloff(last.falloff, falloff.falloff)) {
            last.shapes.push(...slotSketch(layer.slot, name))
        } else {
            drawn.push({ id: name, light, kind: 'sketch', shapes: slotSketch(layer.slot, name), ...falloff })
        }
    }
    return drawn
}

/** Whether the party sees a door it opened straight ahead, or stands in its doorway: a drawn view shows its doors shut. */
const seesOpenedDoorAhead = (layers: readonly ViewLayer[]) =>
    layers.some(layer => layer.type === 'piece' && layer.slot.face === 'front' && layer.slot.lane === 0 && layer.slot.door === 'open')

/**
 * The view from where the party stands: the author's drawn view when there is one, else the view composed of
 * `layers`, the party's `viewLayers` as far as `drawnSight`. A drawn view pictures the doors ahead as the author drew
 * them, shut: once the party has opened one, the composed view shows it open. The square past sight is drawn as dim
 * as the light reaching it; at a sight of 0, that square is the party's own, and the dark around it lifts by as much.
 */
export function walkScene(walking: Walking, layers: readonly ViewLayer[], pictures: WalkPictures): WalkScene {
    const { dungeon, party, sight } = walking
    const backgroundId = seesOpenedDoorAhead(layers) ? null : viewOf(dungeon, party.square, party.facing)
    const pictureUrl = backgroundId === null ? null : pictures.background(backgroundId)
    const light = fadingLight(walking.sightFraction)
    const falls = pictureUrl === null && dungeon.sightFrom !== undefined ? laneFalls(sight, light, floorReader(walking)) : null
    const shown = { sight, light: sight > 0 && light > 0 ? light : 1, falls }

    return {
        key: `${squarePlaceText(party.square)} ${party.facing} ${String(sight)} ${String(light)} ${(party.opened ?? []).join(' ')}`,
        pictureUrl,
        backdropUrl: pictureUrl === null ? pieceOf(dungeon, BACKDROP_PIECE, pictures)?.url ?? null : null,
        layers: pictureUrl === null ? composedLayers(dungeon, party.facing, layers, pictures, shown) : [],
        darkness: sight === 0 ? 1 - light : 0,
        lightFall: falls,
    }
}

/** Every move the party makes from a square. */
const MOVES: readonly WalkCommand[] = ['forward', 'back', 'turnLeft', 'turnRight']

/**
 * The views one move away from where the party stands, ahead, behind and on either side, the one after the `last` move
 * made again first: drawn while this one shows, each is there the moment the party moves. A door ahead opens as the walk
 * would open it, a door locked until a condition opening once `holds` says the condition does; a move that leaves the
 * party where it stands needs nothing.
 */
export function scenesAround(
    walking: Walking,
    pictures: WalkPictures,
    holds: (condition: StoredCondition) => boolean,
    last: WalkCommand = 'forward',
): WalkScene[] {
    const { dungeon, party, sight } = walking

    return [last, ...MOVES.filter(command => command !== last)].flatMap(command => {
        const move = moveParty(dungeon, party, command, mark => isLockedDoor(mark, holds), sight)

        return move.outcome === 'bumped' || move.outcome === 'locked'
            ? []
            : [walkScene({ ...walking, party: move.state }, viewLayers(dungeon, move.state, drawnSight(walking), holds), pictures)]
    })
}
