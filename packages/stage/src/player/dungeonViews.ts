import type { ScheduledTask, Scheduler } from '../ports/timers'
import { sceneFiles, viewParts, viewSize, type ViewPart, type ViewSheet } from './viewSheets'
import type { WalkScene } from './walkScene'

/** Where views are drawn: the browser's canvases in the applications (`createBrowserViewCanvas`). */
export interface ViewCanvasPort {
    /** Loads a picture, or finds it cannot be: it is then left out of the views. Never rejects. */
    load: (url: string) => Promise<void>
    isLoaded: (url: string) => boolean
    /** Lets go of the pictures loaded before that are not among these, but for the latest few. */
    letGoOfOthers: (urls: readonly string[]) => void
    /** A loaded picture moves by itself, as an animated GIF or SVG does: it is shown as it is, never drawn on a sheet. */
    moves: (url: string) => boolean
    /** Draws one more step of a sheet ahead of its showing, kept for a while. Whether it is drawn whole. */
    ready: (sheet: ViewSheet) => boolean
    /** Shows a sheet on the page's canvas, drawing first what was not readied of it. */
    show: (canvas: HTMLCanvasElement, sheet: ViewSheet) => void
    /** Lets go of every view drawn and picture loaded. */
    letGo: () => void
    /** How many of the screen's pixels one of the page's takes. */
    pixelRatio: () => number
}

export interface DungeonViewsDependencies {
    canvas: ViewCanvasPort
    scheduler: Scheduler
    /** How wide the view's window is on the page, in the page's pixels. */
    windowWidth: () => number
}

/** The view from where the party stands, and those one move away, the likeliest next first. */
export interface ViewsAround {
    here: WalkScene
    around: readonly WalkScene[]
}

/** The views of a player's dungeons, each drawn as few pictures as can be, no larger than the screen shows nor than the pieces are. */
export interface DungeonViews {
    /** The size the views are drawn at now. */
    size: () => { width: number; height: number }
    /** What a view is made of. Null while a file of it is still loading. */
    partsOf: (scene: WalkScene) => ViewPart[] | null
    load: (scene: WalkScene) => Promise<void>
    /**
     * Loads the files of these views at once, letting go of those of the views left behind, and unless the party is
     * moving, draws the views one move away, one at a time. What was asked for before and is not drawn yet is given up.
     * Null while no walk waits for a move: nothing is readied, nor let go of.
     */
    readyViews: (views: ViewsAround | null, isMoving: boolean) => void
    show: (canvas: HTMLCanvasElement, sheet: ViewSheet) => void
    /** The game is left: nothing more is drawn ahead, and what was kept is let go of. */
    end: () => void
}

/** The breath left before each view drawn ahead, for the frame of the move just over. */
export const BETWEEN_VIEWS_MILLISECONDS = 20
/** The breath left between two steps of a view drawn ahead: a key pressed or a frame due meanwhile goes first. */
export const BETWEEN_STEPS_MILLISECONDS = 4

export function createDungeonViews({ canvas, scheduler, windowWidth }: DungeonViewsDependencies): DungeonViews {
    let next: ScheduledTask | undefined
    /** Counts the lists of views asked for, so that one replaced stops. */
    let asked = 0

    const size = () => viewSize(windowWidth() * canvas.pixelRatio())
    const partsOf = (scene: WalkScene) => sceneFiles(scene).every(canvas.isLoaded) ? viewParts(scene, size(), canvas.moves) : null
    const load = async (scene: WalkScene) => {
        await Promise.all(sceneFiles(scene).map(canvas.load))
    }

    /** Draws the sheets one step at a time, then calls `done`. */
    function readySheets(sheets: readonly ViewSheet[], done: () => void) {
        const [sheet, ...others] = sheets

        if (sheet === undefined) {
            done()
            return
        }
        const left = canvas.ready(sheet) ? others : sheets

        next = scheduler.start(() => readySheets(left, done), BETWEEN_STEPS_MILLISECONDS)
    }

    async function readyScene(scene: WalkScene, thisAsk: number, done: () => void) {
        await load(scene)

        if (thisAsk === asked) {
            readySheets((partsOf(scene) ?? []).flatMap(part => part.kind === 'sheet' ? [part.sheet] : []), done)
        }
    }

    function readyFrom(scenes: readonly WalkScene[], thisAsk: number) {
        const [scene, ...others] = scenes

        next = scene === undefined
            ? undefined
            : scheduler.start(() => void readyScene(scene, thisAsk, () => readyFrom(others, thisAsk)), BETWEEN_VIEWS_MILLISECONDS)
    }

    return {
        size,
        partsOf,
        load,
        readyViews: (views, isMoving) => {
            next?.cancel()
            asked++

            if (views === null) {
                return
            }
            const scenes = [views.here, ...views.around]

            canvas.letGoOfOthers(scenes.flatMap(sceneFiles))
            scenes.forEach(scene => void load(scene))

            if (!isMoving) {
                readyFrom(views.around, asked)
            }
        },
        show: canvas.show,
        end: () => {
            next?.cancel()
            asked++
            canvas.letGo()
        },
    }
}
