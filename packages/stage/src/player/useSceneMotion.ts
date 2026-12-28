import { computed, onScopeDispose, readonly, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import type { WalkCommand } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from '../ports/timers'

/** How long a step's slide or a turn's quarter turn lasts: about a fifth of a second. */
export const MOTION_MILLISECONDS = 200
/**
 * How long a move waits at most for the view to say its motion played to the end. The motion starts with the first
 * frame that draws the new view, which a slow machine can delay: ending the move at a fixed time would cut it short.
 */
export const LONGEST_MOTION_MILLISECONDS = 3 * MOTION_MILLISECONDS
/** How often a movement key held down moves again: a steady pace, whatever the keyboard's own repeat. */
export const REPEAT_MILLISECONDS = 280

/** What the view plays after a move: the slide of a step, the quarter turn of a turn, or the small shake of a bump. */
export type SceneMotion = WalkCommand | 'bump'

/** The class of what plays a motion to its end: the view coming in for a slide or a turn, the frame for a shake. */
function settlingClass(motion: SceneMotion): string {
    return motion === 'bump' ? 'bump' : `into-${motion}`
}

/** A view drawn, coming in or going out as a move plays. */
export interface ShownScene<Scene> {
    scene: Scene
    /** `into-forward`, `out-forward`… for the view coming in and the one going out; null while nothing moves. */
    motionClass: string | null
}

/** A movement button of the pad beside the view: the command it gives, its glyph, its name for screen readers, and its tooltip. */
export interface PadButton {
    command: WalkCommand
    glyph: string
    label: string
    title: string
    /** The key that does the same, which the button shows when the player asks for keys: empty for none. */
    key: string
}

export interface SceneMotionDependencies<Scene> {
    scheduler: Scheduler
    /** With less motion, each view replaces the last at once. */
    lessMotion: () => boolean
    /** The view shown now, null when none is. */
    scene: () => Scene | null
    /** Carries out a command: the motion its view plays, null for none. */
    act: (command: WalkCommand) => SceneMotion | null
    /** Called once a move's motion is over, or at once for a move without one, before the move waiting plays. */
    onSettled?: () => void
    /** Called once the view is gone, its moves under way stopped. */
    onGone?: () => void
}

export interface SceneMotionPlayer<Scene> {
    /** The view shown, then, while a slide or a turn plays, the one it left, each with the part of the move it plays. */
    readonly shownScenes: ComputedRef<readonly ShownScene<Scene>[]>
    readonly motion: Readonly<Ref<SceneMotion | null>>
    /** While a move's slide, turn or shake plays, the movement buttons stay on screen but take no press. */
    readonly isMoving: ComputedRef<boolean>
    /** A movement button pressed or tapped, or a swipe: nothing while a move plays. */
    press: (command: WalkCommand) => void
    /** A movement key pressed down: it moves now, then again at a steady pace until released, one move waiting at most while one plays. */
    hold: (command: WalkCommand) => void
    release: (command: WalkCommand) => void
    /** Whatever key is held is let go, and the move waiting forgotten: the one playing is the last. */
    stopMoving: () => void
    /**
     * An animation of the view ended, named by the class that played it: once it is the view coming in (or the frame's
     * shake), the move is over and the move waiting plays.
     */
    settle: (motionClass: string | null) => void
}

/**
 * Moves between still views, as a walk through a dungeon or along a street plays them: each command carried out
 * at once, its slide, turn or shake played for a moment while the buttons wait, a key held down repeating at a
 * steady pace, and a key pressed during a move kept until it is over.
 */
export function useSceneMotion<Scene>(dependencies: SceneMotionDependencies<Scene>): SceneMotionPlayer<Scene> {
    const { scheduler } = dependencies
    const previousScene = shallowRef<Scene | null>(null)
    const motion = ref<SceneMotion | null>(null)
    let motionEnd: ScheduledTask | undefined
    let repeat: ScheduledTask | undefined
    let heldCommand: WalkCommand | null = null
    let waiting: WalkCommand | null = null

    function endMotion() {
        motionEnd?.cancel()
        motionEnd = undefined
        motion.value = null
        previousScene.value = null
        dependencies.onSettled?.()
        const next = waiting

        waiting = null

        if (next !== null) {
            run(next)
        }
    }

    function run(command: WalkCommand) {
        const before = dependencies.scene()
        const played = dependencies.act(command)

        if (played === null || dependencies.lessMotion() || dependencies.scene() === null) {
            dependencies.onSettled?.()
            return
        }
        previousScene.value = played === 'bump' ? null : before
        motion.value = played
        motionEnd = scheduler.start(endMotion, LONGEST_MOTION_MILLISECONDS)
    }

    /** A move asked by a key: played now, or once the move playing is over, the latest ask waiting alone. */
    function ask(command: WalkCommand) {
        if (motion.value === null) {
            run(command)
        } else {
            waiting = command
        }
    }

    function repeatHeld() {
        if (heldCommand !== null) {
            ask(heldCommand)
            repeat = scheduler.start(repeatHeld, REPEAT_MILLISECONDS)
        }
    }

    function stopHolding() {
        heldCommand = null
        repeat?.cancel()
        repeat = undefined
    }

    function stopMoving() {
        stopHolding()
        waiting = null
    }

    /** The view gone (a scene played, a way out, a building entered, going back) stops the moves under way. */
    watch(() => dependencies.scene() === null, isGone => {
        if (isGone) {
            stopMoving()
            motionEnd?.cancel()
            motionEnd = undefined
            motion.value = null
            previousScene.value = null
            dependencies.onGone?.()
        }
    }, { flush: 'sync' })

    onScopeDispose(() => {
        stopHolding()
        motionEnd?.cancel()
    })

    return {
        shownScenes: computed(() => {
            const current = dependencies.scene()
            const played = motion.value === null || motion.value === 'bump' ? null : motion.value
            const shown: ShownScene<Scene>[] = current === null ? [] : [{ scene: current, motionClass: played === null ? null : settlingClass(played) }]

            return previousScene.value === null || played === null ? shown : [...shown, { scene: previousScene.value, motionClass: `out-${played}` }]
        }),
        motion: readonly(motion),
        isMoving: computed(() => motion.value !== null),
        press: command => {
            if (motion.value === null && dependencies.scene() !== null) {
                run(command)
            }
        },
        hold: command => {
            if (heldCommand === command || dependencies.scene() === null) {
                return
            }
            stopHolding()
            heldCommand = command
            ask(command)
            repeat = scheduler.start(repeatHeld, REPEAT_MILLISECONDS)
        },
        release: command => {
            if (heldCommand === command) {
                stopHolding()
            }
        },
        stopMoving,
        settle: motionClass => {
            if (motion.value !== null && motionClass === settlingClass(motion.value)) {
                endMotion()
            }
        },
    }
}
