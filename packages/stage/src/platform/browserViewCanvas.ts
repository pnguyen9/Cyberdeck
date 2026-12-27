import type { ViewCanvasPort } from '../player/dungeonViews'
import { floorStrips } from '../player/floorPicture'
import type { Falloff, FloorShade } from '../player/lightFall'
import type { Colour, FloorPicture, UprightPicture, ViewBox, ViewSheet, ViewPicture, ViewStep } from '../player/viewSheets'
import { SKETCH_HEIGHT, SKETCH_WIDTH } from '../player/wallSketch'
import { loadCanvasPicture, releaseImage, type CanvasPicture } from './browserPictures'

/** The sheets kept drawn: two for each view one move away, as a picture moving by itself in a view splits it in two. */
const KEPT_SHEETS = 10
/**
 * The pictures kept loaded: those of the views around the party always, then the latest used, up to this many in all.
 * In Firefox each takes the memory of its drawing too, up to 6 megabytes for one as large as the view.
 */
const KEPT_PICTURES = 32
/** How wide the lines around the sketch's walls are, in the pieces' pixels. */
const SKETCH_LINE = 4

/** A sheet drawn, or being drawn a step at a time, on a canvas kept off the page. */
interface DrawnSheet {
    canvas: HTMLCanvasElement
    context: CanvasRenderingContext2D | null
    stepsDrawn: number
}

const cssColour = ([red, green, blue, opacity]: Colour) => `rgb(${String(red)} ${String(green)} ${String(blue)} / ${String(opacity)})`

/** Moves an entry to the end of the map, the last to be let go of. */
function touch<Value>(entries: Map<string, Value>, key: string, value: Value) {
    entries.delete(key)
    entries.set(key, value)
}

/** The context of a canvas kept off the page, cleared at a size, one of the pieces' pixels a unit. */
function clearedContext(canvas: HTMLCanvasElement, { width, height }: ViewSheet): CanvasRenderingContext2D | null {
    // Sizing a canvas anew also clears it and sets its context back.
    canvas.width = width
    canvas.height = height
    // In the computer's memory, not the graphics card's: only the views on the page take room there.
    const context = canvas.getContext('2d', { willReadFrequently: true })

    context?.scale(width / SKETCH_WIDTH, height / SKETCH_HEIGHT)
    return context
}

/** Where a picture stands in its box. One without a size of its own, as an SVG may be, fills it. */
function fittedBox(image: HTMLImageElement, box: ViewBox, fit: 'cover' | 'standing'): ViewBox {
    const { naturalWidth, naturalHeight } = image

    if (naturalWidth === 0 || naturalHeight === 0) {
        return box
    }
    const across = box.width / naturalWidth
    const down = box.height / naturalHeight
    const scale = fit === 'cover' ? Math.max(across, down) : Math.min(across, down)
    const width = naturalWidth * scale
    const height = naturalHeight * scale

    return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) * (fit === 'cover' ? 0.5 : 1), width, height }
}

function drawUpright(context: CanvasRenderingContext2D, picture: UprightPicture, image: HTMLImageElement) {
    const { left, top, width, height } = fittedBox(image, picture.box, picture.fit)

    context.save()
    // Shrunk to less than half, a picture drawn at the default quality skips pixels, and its edges break up.
    context.imageSmoothingQuality = width * context.canvas.width / SKETCH_WIDTH < image.naturalWidth / 2 ? 'high' : 'low'

    if (picture.isMirrored) {
        context.translate(SKETCH_WIDTH, 0)
        context.scale(-1, 1)
    }
    context.drawImage(image, left, top, width, height)
    context.restore()
}

/** The largest side of the square a picture lying on the floor is turned on before it is laid flat, in pixels. */
const LARGEST_FLOOR_SIDE = 1024

/**
 * Draws a picture flat on a square's floor: turned the way the party faces on a canvas of its own, as wide as the square's
 * near edge on the sheet, then laid down strip by strip.
 */
function drawOnFloor(context: CanvasRenderingContext2D, { place }: FloorPicture, image: HTMLImageElement) {
    const strips = floorStrips(place, SKETCH_HEIGHT / context.canvas.height)
    const nearEdge = (strips.at(-1)?.width ?? 0) / SKETCH_WIDTH * context.canvas.width
    const side = Math.min(LARGEST_FLOOR_SIDE, Math.ceil(nearEdge))
    const turned = document.createElement('canvas')

    turned.width = side
    turned.height = side
    const turnedContext = turned.getContext('2d', { willReadFrequently: true })

    if (turnedContext === null || side === 0) {
        return
    }
    turnedContext.translate(side / 2, side / 2)
    turnedContext.rotate(-place.quarterTurns * Math.PI / 2)
    turnedContext.drawImage(image, -side / 2, -side / 2, side, side)

    for (const { from, to, left, top, width, height } of strips) {
        context.drawImage(turned, 0, from * side, side, (to - from) * side, left, top, width, height)
    }
    // Sized to nothing, it gives its memory back at once.
    turned.width = 0
    turned.height = 0
}

function drawImage(context: CanvasRenderingContext2D, picture: ViewPicture, image: HTMLImageElement) {
    if (picture.fit === 'floor') {
        drawOnFloor(context, picture, image)
    } else {
        drawUpright(context, picture, image)
    }
}

function drawHalo(context: CanvasRenderingContext2D, step: Extract<ViewStep, { kind: 'halo' }>) {
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1)

    step.stops.forEach(({ at, colour }) => gradient.addColorStop(at, cssColour(colour)))
    context.save()
    context.translate(SKETCH_WIDTH / 2, SKETCH_HEIGHT / 2)
    context.scale(step.radiusX * SKETCH_WIDTH, step.radiusY * SKETCH_HEIGHT)
    context.fillStyle = gradient
    context.fillRect(-1 / step.radiusX, -1 / step.radiusY, 2 / step.radiusX, 2 / step.radiusY)
    context.restore()
}

function drawPolygon(context: CanvasRenderingContext2D, step: Extract<ViewStep, { kind: 'polygon' }>) {
    const outline = new Path2D(`M${step.points.split(' ').join('L')}Z`)

    context.fillStyle = cssColour(step.fill)
    context.strokeStyle = cssColour(step.stroke)
    context.lineWidth = SKETCH_LINE
    context.lineJoin = 'round'
    context.fill(outline)
    context.stroke(outline)
}

/** The black a falloff leaves over the view, a gradient alike on both sides of its middle. */
function falloffGradient(context: CanvasRenderingContext2D, { axis, reach, stops }: Falloff): CanvasGradient {
    const middleX = SKETCH_WIDTH / 2
    const middleY = SKETCH_HEIGHT / 2
    const gradient = axis === 'across'
        ? context.createLinearGradient(middleX - reach, 0, middleX + reach, 0)
        : context.createLinearGradient(0, middleY - reach, 0, middleY + reach)

    for (const { at, light } of [...stops].reverse()) {
        gradient.addColorStop((1 - at) / 2, cssColour([0, 0, 0, 1 - light]))
    }
    stops.forEach(({ at, light }) => gradient.addColorStop((1 + at) / 2, cssColour([0, 0, 0, 1 - light])))
    return gradient
}

/** Draws a shade over the floor and the ceiling, whole or only the lanes it is between, which meet in the middle of the view. */
function drawFloorShade(context: CanvasRenderingContext2D, { falloff, between }: FloorShade) {
    context.fillStyle = falloffGradient(context, falloff)

    if (between === undefined) {
        context.fillRect(0, 0, SKETCH_WIDTH, SKETCH_HEIGHT)
        return
    }
    const middleX = SKETCH_WIDTH / 2
    const [left, right] = [between.left, between.right].map(edge => String(middleX + edge * SKETCH_WIDTH))
    const middle = `M${String(middleX)},${String(SKETCH_HEIGHT / 2)}`

    // Filled as a shape of its own: clipping the view to it costs twice the time.
    context.fill(new Path2D([0, SKETCH_HEIGHT].map(edge => `${middle}L${String(left)},${String(edge)}L${String(right)},${String(edge)}Z`).join('')))
}

/** The dungeons' views drawn on the browser's canvases, the latest few kept drawn, and their pictures kept loaded. */
export function createBrowserViewCanvas(): ViewCanvasPort {
    const pictures = new Map<string, CanvasPicture>()
    const loading = new Map<string, Promise<void>>()
    const drawn = new Map<string, DrawnSheet>()
    /** Where walls and pictures are drawn and darkened on their own, before they join the view. */
    const shade = document.createElement('canvas')
    /** Counts the games left, so that a picture still loading for one is not kept. */
    let gamesLeft = 0

    /** Lets go of a loaded picture, its memory given back. */
    function forgetPicture(url: string) {
        const image = pictures.get(url)?.image ?? null

        pictures.delete(url)

        if (image !== null) {
            releaseImage(image)
        }
    }

    async function loadPicture(url: string) {
        const game = gamesLeft
        const picture = await loadCanvasPicture(url)

        if (game !== gamesLeft) {
            if (picture.image !== null) {
                releaseImage(picture.image)
            }
            return
        }
        const isFoundAtLast = picture.image !== null && pictures.get(url)?.image === null

        touch(pictures, url, picture)
        loading.delete(url)

        if (isFoundAtLast) {
            // The views drawn so far lack it.
            drawn.clear()
        }
    }

    /** Draws a picture in its place, but for one that cannot be shown. */
    function drawPicture(context: CanvasRenderingContext2D, picture: ViewPicture) {
        const image = pictures.get(picture.url)?.image ?? null

        if (image !== null) {
            drawImage(context, picture, image)
        }
    }

    /** The shade's canvas, cleared at the sheet's size: kept as it is when it has that size, as sizing it takes its memory anew. */
    function clearedShade(sheet: ViewSheet): CanvasRenderingContext2D | null {
        if (shade.width !== sheet.width || shade.height !== sheet.height) {
            return clearedContext(shade, sheet)
        }
        const context = shade.getContext('2d', { willReadFrequently: true })

        if (context !== null) {
            context.globalCompositeOperation = 'source-over'
            context.clearRect(0, 0, SKETCH_WIDTH, SKETCH_HEIGHT)
        }
        return context
    }

    /** Darkens the floor and the ceiling. Several shades are added up on their own first, so that no seam shows where their edges meet. */
    function drawFloorShades(context: CanvasRenderingContext2D, shades: readonly FloorShade[], sheet: ViewSheet) {
        const [only] = shades

        if (only !== undefined && shades.length === 1) {
            drawFloorShade(context, only)
            return
        }
        const shadeContext = clearedShade(sheet)

        if (shadeContext === null) {
            return
        }
        shadeContext.globalCompositeOperation = 'lighter'
        shades.forEach(floorShade => {
            drawFloorShade(shadeContext, floorShade)
        })
        context.drawImage(shade, 0, 0, SKETCH_WIDTH, SKETCH_HEIGHT)
    }

    /** Draws walls and pictures on their own, darkens them, then joins them to the view. */
    function drawDarkened(context: CanvasRenderingContext2D, step: Extract<ViewStep, { kind: 'darkened' }>, sheet: ViewSheet) {
        const shadeContext = clearedShade(sheet)

        if (shadeContext === null) {
            return
        }
        step.drawn.forEach(drawnStep => {
            drawStep(shadeContext, drawnStep, sheet)
        })
        shadeContext.globalCompositeOperation = 'source-atop'
        shadeContext.fillStyle = typeof step.shade === 'number' ? cssColour([0, 0, 0, 1 - step.shade]) : falloffGradient(shadeContext, step.shade)
        shadeContext.fillRect(0, 0, SKETCH_WIDTH, SKETCH_HEIGHT)
        context.drawImage(shade, 0, 0, SKETCH_WIDTH, SKETCH_HEIGHT)
    }

    function drawStep(context: CanvasRenderingContext2D, step: ViewStep, sheet: ViewSheet) {
        if (step.kind === 'fill') {
            context.fillStyle = cssColour(step.colour)
            context.fillRect(step.box.left, step.box.top, step.box.width, step.box.height)
        } else if (step.kind === 'halo') {
            drawHalo(context, step)
        } else if (step.kind === 'polygon') {
            drawPolygon(context, step)
        } else if (step.kind === 'image') {
            drawPicture(context, step)
        } else if (step.kind === 'floorShades') {
            drawFloorShades(context, step.shades, sheet)
        } else {
            drawDarkened(context, step, sheet)
        }
    }

    /** The sheet as kept off the page, whole, in part or still empty: a new one takes the canvas of the one unused the longest. */
    function keptSheet(sheet: ViewSheet): DrawnSheet {
        const key = JSON.stringify([sheet.width, sheet.steps])
        const known = drawn.get(key)

        if (known !== undefined) {
            touch(drawn, key, known)
            return known
        }
        const [oldest] = drawn
        const reused = drawn.size >= KEPT_SHEETS ? oldest : undefined

        if (reused !== undefined) {
            drawn.delete(reused[0])
        }
        const canvas = reused?.[1].canvas ?? document.createElement('canvas')
        const kept = { canvas, context: clearedContext(canvas, sheet), stepsDrawn: 0 }

        drawn.set(key, kept)
        return kept
    }

    /** Draws the next step of a sheet, if any is left. Whether it is then whole. */
    function drawNextStep(kept: DrawnSheet, sheet: ViewSheet): boolean {
        const step = sheet.steps[kept.stepsDrawn]

        if (step === undefined || kept.context === null) {
            return true
        }
        drawStep(kept.context, step, sheet)
        kept.stepsDrawn++
        return kept.stepsDrawn === sheet.steps.length
    }

    return {
        load: url => {
            const known = pictures.get(url)

            // A picture that failed is tried again: a phone short of memory may show it the next time.
            if (known !== undefined && known.image !== null) {
                touch(pictures, url, known)
                return Promise.resolve()
            }
            const underWay = loading.get(url) ?? loadPicture(url)

            loading.set(url, underWay)
            return underWay
        },
        isLoaded: url => pictures.has(url),
        letGoOfOthers: urls => {
            const needed = new Set(urls)
            const others = [...pictures.keys()].filter(url => !needed.has(url))

            others.slice(0, Math.max(0, pictures.size - KEPT_PICTURES)).forEach(forgetPicture)
        },
        moves: url => pictures.get(url)?.moves === true,
        ready: sheet => drawNextStep(keptSheet(sheet), sheet),
        show: (canvas, sheet) => {
            const kept = keptSheet(sheet)

            while (!drawNextStep(kept, sheet)) {
                // Each turn draws a step left.
            }
            canvas.width = sheet.width
            canvas.height = sheet.height
            canvas.getContext('2d')?.drawImage(kept.canvas, 0, 0)
        },
        letGo: () => {
            // A canvas sized to nothing gives its memory back at once, before the browser collects it.
            [...[...drawn.values()].map(kept => kept.canvas), shade].forEach(canvas => {
                canvas.width = 0
                canvas.height = 0
            })
            drawn.clear()
            Array.from(pictures.keys()).forEach(forgetPicture)
            loading.clear()
            gamesLeft++
        },
        pixelRatio: () => window.devicePixelRatio,
    }
}
