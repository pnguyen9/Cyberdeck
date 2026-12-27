import type { FloorPlace } from './floorPicture'
import { floorShades, isSameFalloff, type Falloff, type FloorShade } from './lightFall'
import type { DrawnLayer, WalkScene } from './walkScene'
import { SKETCH_HEIGHT, SKETCH_WIDTH, type SketchShape } from './wallSketch'

/**
 * A dungeon's view as steps to draw on one picture, whatever the number of its layers, so that the screen has a single
 * picture to hold and move. Its places are those of the wall sets' pieces, 1600 × 900.
 */

/** The widest a view is drawn, the wall sets' own width: a larger window scales the drawn view up. */
export const WIDEST_VIEW = SKETCH_WIDTH
/** A view's width is a multiple of this, so that its height, 9 for 16, is whole. */
const WIDTH_STEP = 16

export type Colour = readonly [red: number, green: number, blue: number, opacity: number]

/** A rectangle of the view, in the pieces' own pixels. */
export interface ViewBox {
    left: number
    top: number
    width: number
    height: number
}

/** `cover` fills the box, cut to its shape; `standing` shows whole, its foot on the box's bottom edge. */
export type PictureFit = 'cover' | 'standing'

/** A picture's file and its place in a view, upright. */
export interface UprightPicture {
    url: string
    box: ViewBox
    fit: PictureFit
    isMirrored: boolean
}

/** A picture lying on the floor of a square. */
export interface FloorPicture {
    url: string
    fit: 'floor'
    place: FloorPlace
}

export type ViewPicture = UprightPicture | FloorPicture

/** A picture in its place, darkened by as much as `light` is under 1. */
type PlacedPicture = UprightPicture & { light: number }

/** A wall of the engine's sketch: its corners as `points` writes them, `x,y` between spaces. */
interface PolygonStep {
    kind: 'polygon'
    points: string
    fill: Colour
    stroke: Colour
}

type ImageStep = { kind: 'image' } & ViewPicture

/** The light left on what is darkened: the same all over, or falling off. */
export type Shade = number | Falloff

export type ViewStep =
    | { kind: 'fill'; box: ViewBox; colour: Colour }
    /** An ellipse of colours around the middle of the view, its radii in shares of the view's width and height. */
    | { kind: 'halo'; radiusX: number; radiusY: number; stops: readonly { at: number; colour: Colour }[] }
    | PolygonStep
    | ImageStep
    /** Walls and pictures under the same shade, the farthest first, drawn together and darkened once: darkening each costs as much as the whole view. */
    | { kind: 'darkened'; shade: Shade; drawn: readonly (PolygonStep | ImageStep)[] }
    /** The floor and the ceiling, with all drawn so far, darkened where the light falls off, by shades side by side. */
    | { kind: 'floorShades'; shades: readonly FloorShade[] }

/** One picture of a view, drawn from its steps at a size in the screen's pixels. */
export interface ViewSheet {
    width: number
    height: number
    steps: readonly ViewStep[]
    /** What it draws, the farthest first: `backdrop`, `piece front 1`, `sketch left 0 at 0.8`. */
    layers: readonly string[]
}

/**
 * What a view is made of, the farthest first: sheets, and between them what cannot be drawn once for all, a picture that
 * moves by itself or the name of one without a file.
 */
export type ViewPart =
    | { kind: 'sheet'; sheet: ViewSheet }
    | { kind: 'moving' } & PlacedPicture
    | { kind: 'name'; name: string; box: ViewBox; light: number }

const WHOLE_VIEW: ViewBox = { left: 0, top: 0, width: SKETCH_WIDTH, height: SKETCH_HEIGHT }

/** The engine's sketch, in the colours of a cellar: dark earth, brown stone darkening with distance, oak doors. */
const CEILING: Colour = [23, 17, 12, 1]
const FLOOR: Colour = [42, 32, 24, 1]
const STONE: Colour = [122, 100, 80, 1]
const STONE_EDGE: Colour = [24, 16, 10, 0.9]
const OAK: Colour = [110, 68, 36, 1]
const OAK_EDGE: Colour = [40, 22, 8, 0.95]
const DISTANCE: Colour = [12, 9, 6, 1]
/** How much of the distance's colour each square on adds, and how lit a wall along the lane is beside one facing the party. */
const SHADE_PER_SQUARE = 0.17
const SIDE_LIGHT = 0.85

/**
 * Beyond a written sight, the far middle of the engine's own floor and ceiling sinks into the dark. A counter's sight
 * has its light fall off instead, alike all across the view.
 */
const GLOOM: ViewStep = {
    kind: 'halo',
    radiusX: 0.3,
    radiusY: 0.3,
    stops: [{ at: 0.4, colour: [5, 3, 2, 1] }, { at: 1, colour: [5, 3, 2, 0] }],
}

const lit = ([red, green, blue, opacity]: Colour, light: number): Colour => [red * light, green * light, blue * light, opacity]

function mixed(from: Colour, to: Colour, share: number): Colour {
    const between = (first: number, second: number) => first + (second - first) * share

    return [between(from[0], to[0]), between(from[1], to[1]), between(from[2], to[2]), between(from[3], to[3])]
}

function sketchStep(shape: SketchShape, light: number): PolygonStep {
    const surface = shape.isDoor ? OAK : shape.kind === 'side' ? lit(STONE, SIDE_LIGHT) : STONE
    const fill = mixed(surface, DISTANCE, Math.min(1, shape.depth * SHADE_PER_SQUARE))

    return { kind: 'polygon', points: shape.points, fill: lit(fill, light), stroke: lit(shape.isDoor ? OAK_EDGE : STONE_EDGE, light) }
}

/**
 * Too dark to see: the darkness closes in around the party, the walls beside it dimly made out at the edges, nothing
 * past them.
 */
function darknessStep(darkness: number): ViewStep {
    return {
        kind: 'halo',
        radiusX: 0.9,
        radiusY: 0.85,
        stops: [[0.3, 0.97], [0.75, 0.62], [1, 0.4]].map(([at = 0, opacity = 0]) => ({ at, colour: [3, 2, 1, opacity * darkness] })),
    }
}

/** The size a view is drawn at to fill a window `windowWidth` of the screen's pixels wide: never wider than the pieces are. */
export function viewSize(windowWidth: number): { width: number; height: number } {
    const width = Math.min(WIDEST_VIEW, Math.max(WIDTH_STEP, Math.ceil(windowWidth / WIDTH_STEP) * WIDTH_STEP))

    return { width, height: width * SKETCH_HEIGHT / SKETCH_WIDTH }
}

/** The files a view is drawn from: its drawn view, its backdrop, its pieces and the pictures standing in it. */
export function sceneFiles(scene: WalkScene): string[] {
    const layerFiles = scene.layers.flatMap(layer => layer.kind === 'sketch' || layer.url === null ? [] : [layer.url])

    return [...new Set([scene.pictureUrl, scene.backdropUrl, ...layerFiles].filter(url => url !== null))]
}

/** Whether what takes two shades can be darkened at once. */
const isSameShade = (first: Shade, second: Shade) =>
    typeof first === 'number' || typeof second === 'number' ? first === second : isSameFalloff(first, second)

/** A view gathered from its layers in order: what is drawn once joins the sheet under way, what is not ends it. */
class PartsGathered {
    readonly parts: ViewPart[] = []
    private steps: ViewStep[] = []
    private layers: string[] = []

    constructor(private readonly size: { width: number; height: number }, readonly moves: (url: string) => boolean) {}

    draw(layer: string, steps: readonly ViewStep[]) {
        this.steps.push(...steps)
        this.layers.push(layer)
    }

    picture(layer: string, picture: PlacedPicture) {
        if (this.moves(picture.url)) {
            this.place({ kind: 'moving', ...picture })
        } else {
            const { light, ...upright } = picture

            this.drawPicture(layer, upright, light)
        }
    }

    /** Draws a picture, moving or not. */
    drawPicture(layer: string, picture: ViewPicture, light: number) {
        if (light >= 1) {
            this.draw(layer, [{ kind: 'image', ...picture }])
        } else {
            this.drawDarkened(layer, [{ kind: 'image', ...picture }], light)
        }
    }

    /** Draws walls or a picture darkened. They join those drawn just before them when they take the same shade. */
    drawDarkened(layer: string, drawn: readonly (PolygonStep | ImageStep)[], shade: Shade) {
        const last = this.steps.at(-1)

        if (last?.kind === 'darkened' && isSameShade(last.shade, shade)) {
            this.steps[this.steps.length - 1] = { ...last, drawn: [...last.drawn, ...drawn] }
            this.layers.push(layer)
        } else {
            this.draw(layer, [{ kind: 'darkened', shade, drawn }])
        }
    }

    place(part: ViewPart) {
        this.endSheet()
        this.parts.push(part)
    }

    endSheet() {
        if (this.steps.length > 0) {
            this.parts.push({ kind: 'sheet', sheet: { ...this.size, steps: this.steps, layers: this.layers } })
        }
        this.steps = []
        this.layers = []
    }
}

function gatherLayer(layer: DrawnLayer, gathered: PartsGathered) {
    const { light } = layer
    const layerName = `${layer.kind === 'standing' ? '' : `${layer.kind} `}${layer.id}${light < 1 ? ` at ${String(light)}` : ''}`

    if (layer.kind === 'sketch') {
        if (layer.falloff === undefined) {
            gathered.draw(layerName, layer.shapes.map(shape => sketchStep(shape, light)))
        } else {
            gathered.drawDarkened(layerName, layer.shapes.map(shape => sketchStep(shape, 1)), layer.falloff)
        }
        return
    }

    if (layer.kind === 'piece') {
        const picture = { url: layer.url, box: WHOLE_VIEW, fit: 'cover', isMirrored: layer.isMirrored } as const

        if (layer.falloff === undefined || gathered.moves(layer.url)) {
            gathered.picture(layerName, { ...picture, light })
        } else {
            gathered.drawDarkened(layerName, [{ kind: 'image', ...picture }], layer.falloff)
        }
        return
    }

    if (layer.kind === 'floor') {
        gathered.drawPicture(layerName, { url: layer.url, fit: 'floor', place: layer.place }, light)
        return
    }
    const box = {
        left: layer.box.left / 100 * SKETCH_WIDTH,
        top: layer.box.top / 100 * SKETCH_HEIGHT,
        width: layer.box.width / 100 * SKETCH_WIDTH,
        height: layer.box.height / 100 * SKETCH_HEIGHT,
    }

    if (layer.url === null) {
        gathered.place({ kind: 'name', name: layer.name, box, light })
    } else {
        gathered.picture(layerName, { url: layer.url, box, fit: 'standing', isMirrored: false, light })
    }
}

/** The parts of a view drawn at `size`, `moves` telling the pictures that move by themselves: one sheet when nothing does. */
export function viewParts(scene: WalkScene, size: { width: number; height: number }, moves: (url: string) => boolean): ViewPart[] {
    const gathered = new PartsGathered(size, moves)
    const whole = { box: WHOLE_VIEW, fit: 'cover', isMirrored: false, light: 1 } as const

    if (scene.pictureUrl !== null) {
        gathered.picture('picture', { url: scene.pictureUrl, ...whole })
    } else if (scene.backdropUrl !== null) {
        gathered.picture('backdrop', { url: scene.backdropUrl, ...whole })
    } else {
        gathered.draw('sketch backdrop', [
            { kind: 'fill', box: WHOLE_VIEW, colour: CEILING },
            { kind: 'fill', box: { ...WHOLE_VIEW, top: SKETCH_HEIGHT / 2, height: SKETCH_HEIGHT / 2 }, colour: FLOOR },
            ...(scene.lightFall === null ? [GLOOM] : []),
        ])
    }

    if (scene.lightFall === null) {
        scene.layers.forEach(layer => {
            gatherLayer(layer, gathered)
        })
    } else {
        // The pictures lying on the floor are shaded with it, all at once.
        scene.layers.filter(layer => layer.kind === 'floor').forEach(layer => {
            gatherLayer({ ...layer, light: 1 }, gathered)
        })
        gathered.draw('black', [{ kind: 'floorShades', shades: floorShades(scene.lightFall) }])
        scene.layers.filter(layer => layer.kind !== 'floor').forEach(layer => {
            gatherLayer(layer, gathered)
        })
    }

    if (scene.darkness > 0) {
        gathered.draw('dark', [darknessStep(scene.darkness)])
    }
    gathered.endSheet()
    return gathered.parts
}
