import {
    BACKDROP_PIECE,
    isLockedDoor,
    mirroredPieceName,
    moveParty,
    squarePlaceText,
    viewOf,
    wallPieceName,
    type DungeonWalkState,
    type StoredCondition,
    type StoredDungeon,
    type WalkCommand,
} from '@cyberdeck/core'
import { viewLayers, type ViewLayer } from './wallView'
import { slotSketch, standingBox, type SketchShape, type StandingBox } from './wallSketch'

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

/**
 * A layer of the view as drawn: a piece of the wall set (flipped when it is the other side's piece mirrored), the
 * engine's sketch of the pieces the set lacks, or a picture standing in a square, its name on a plate while it has
 * no file.
 */
export type DrawnLayer =
    | { id: string; kind: 'piece'; url: string; isMirrored: boolean }
    | { id: string; kind: 'sketch'; shapes: SketchShape[] }
    | { id: string; kind: 'standing'; url: string | null; name: string; box: StandingBox }

/** What the view shows from a square and facing: the author's drawn view, else the view composed of pieces. */
export interface WalkScene {
    /** The same for the same square, facing, doors opened and sight: the view drawn anew when it changes. */
    key: string
    /** The author's drawn view, `[view: …]`, which takes the place of everything else. */
    pictureUrl: string | null
    /** The wall set's backdrop, the floor and ceiling; null for the engine's. */
    backdropUrl: string | null
    layers: DrawnLayer[]
    /** At a sight of 0, too dark to see: the view sinks into the dark, the walls around the party dimly made out. */
    isDark: boolean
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

/**
 * The layers of the composed view (`viewLayers`), each piece from the wall set when it holds it, else sketched;
 * sketches side by side drawn as one.
 */
export function composedLayers(dungeon: StoredDungeon, layers: readonly ViewLayer[], pictures: WalkPictures): DrawnLayer[] {
    const drawn: DrawnLayer[] = []

    for (const layer of layers) {
        if (layer.type === 'object') {
            const id = `standing ${String(layer.depth)} ${String(layer.lane)}`
            const url = pictures.picture(layer.characterId, STANDING_PICTURE)

            drawn.push({ id, kind: 'standing', url, name: pictures.characterName(layer.characterId), box: standingBox(layer.depth, layer.lane) })
            continue
        }
        const name = wallPieceName(layer.slot)
        const piece = pieceOf(dungeon, name, pictures)
        const last = drawn.at(-1)

        if (piece !== null) {
            drawn.push({ id: name, kind: 'piece', ...piece })
        } else if (last?.kind === 'sketch') {
            last.shapes.push(...slotSketch(layer.slot, name))
        } else {
            drawn.push({ id: name, kind: 'sketch', shapes: slotSketch(layer.slot, name) })
        }
    }
    return drawn
}

/** Whether the party sees a door it opened straight ahead, or stands in its doorway: a drawn view shows its doors shut. */
const seesOpenedDoorAhead = (layers: readonly ViewLayer[]) =>
    layers.some(layer => layer.type === 'piece' && layer.slot.face === 'front' && layer.slot.lane === 0 && layer.slot.door === 'open')

/**
 * The view from where the party stands: the author's drawn view when there is one, else the view composed of
 * `layers`, the party's `viewLayers`. A drawn view pictures the doors ahead as the author drew them, shut: once the
 * party has opened one, the composed view shows it open.
 */
export function walkScene(
    { dungeon, party, sight }: { dungeon: StoredDungeon; party: DungeonWalkState; sight: number },
    layers: readonly ViewLayer[],
    pictures: WalkPictures,
): WalkScene {
    const backgroundId = seesOpenedDoorAhead(layers) ? null : viewOf(dungeon, party.square, party.facing)
    const pictureUrl = backgroundId === null ? null : pictures.background(backgroundId)

    return {
        key: `${squarePlaceText(party.square)} ${party.facing} ${String(sight)} ${(party.opened ?? []).join(' ')}`,
        pictureUrl,
        backdropUrl: pictureUrl === null ? pieceOf(dungeon, BACKDROP_PIECE, pictures)?.url ?? null : null,
        layers: pictureUrl === null ? composedLayers(dungeon, layers, pictures) : [],
        isDark: sight === 0,
    }
}

/** Every move the party makes from a square. */
const MOVES: readonly WalkCommand[] = ['forward', 'back', 'turnLeft', 'turnRight']

/** The files a view is drawn from: its drawn view, its backdrop, its pieces and the pictures standing in it. */
function sceneFiles(scene: WalkScene): string[] {
    const layerFiles = scene.layers.flatMap(layer => layer.kind === 'sketch' || layer.url === null ? [] : [layer.url])

    return [scene.pictureUrl, scene.backdropUrl, ...layerFiles].filter(url => url !== null)
}

/**
 * The files of the views one move away from where the party stands, ahead, behind and on either side: readied while
 * the view shows, each is drawn the moment the party moves there. A door ahead opens as the walk would open it, a door
 * locked until a condition opening once `holds` says the condition does; a move that leaves the party where it stands
 * needs nothing.
 */
export function filesAround(
    { dungeon, party, sight }: { dungeon: StoredDungeon; party: DungeonWalkState; sight: number },
    pictures: WalkPictures,
    holds: (condition: StoredCondition) => boolean,
): string[] {
    const files = MOVES.flatMap(command => {
        const move = moveParty(dungeon, party, command, mark => isLockedDoor(mark, holds), sight)

        if (move.outcome === 'bumped' || move.outcome === 'locked') {
            return []
        }

        const around = { dungeon, party: move.state, sight }

        return sceneFiles(walkScene(around, viewLayers(dungeon, move.state, sight, holds), pictures))
    })

    return [...new Set(files)]
}
