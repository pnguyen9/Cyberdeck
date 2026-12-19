import { computed, onScopeDispose, readonly, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import {
    squarePlaceText,
    viewOf,
    type DungeonWalkState,
    type PlayerSnapshot,
    type StoredDungeon,
    type WalkCommand,
    type WalkOutcome,
} from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { ScheduledTask, Scheduler } from '../ports/timers'
import { sketchShapes, walkSight, type SketchShape } from './walkSight'

/** How long a step's slide or a turn's quarter turn lasts: about a fifth of a second. */
export const MOTION_MILLISECONDS = 200
/** How often a movement key held down moves the party again: a steady pace, whatever the keyboard's own repeat. */
export const REPEAT_MILLISECONDS = 280

/** What the view plays after a move: the slide of a step, the quarter turn of a turn, or the small shake of a bump. */
export type WalkMotion = WalkCommand | 'bump'

/** What a move did, as the message box and screen readers say it. */
export type WalkOutcomeWords = Parameters<Messages['player']['walkOutcome']>[0]['outcome']

/** What the view shows from a square and facing: the author's picture for it, else the engine's sketch. */
export interface WalkScene {
    /** The same for the same square, facing and doors opened: the view drawn anew when it changes. */
    key: string
    pictureUrl: string | null
    shapes: SketchShape[]
}

/** A view drawn, coming in or going out as a move plays. */
export interface ShownScene {
    scene: WalkScene
    /** `into-forward`, `out-forward`… for the view coming in and the one going out; null while nothing moves. */
    motionClass: string | null
}

export type WalkMessages = Pick<Messages['player'], 'walkFacing' | 'walkAhead' | 'walkSides' | 'walkOutcome'>

export interface WalkDependencies {
    snapshot: () => PlayerSnapshot
    scheduler: Scheduler
    /** With less motion, each view replaces the last at once. */
    lessMotion: () => boolean
    /** Plays a command of the walk through the runtime and shows where the story stands: what it did, null when no walk is shown. */
    move: (command: WalkCommand) => WalkOutcome | null
    /** Plays the sound of what a move did. */
    hear: (outcome: WalkOutcome) => void
    /** The file of a background, the picture the author drew for a view. */
    pictureUrl: (backgroundId: string) => string | null
    messages: () => WalkMessages
}

export interface Walk {
    /** The dungeon walked and where the party stands, during a walk. Null at any other stop. */
    readonly walking: ComputedRef<{ dungeon: StoredDungeon; party: DungeonWalkState } | null>
    /** The view from where the party stands. Null when no walk is shown. */
    readonly scene: ComputedRef<WalkScene | null>
    /**
     * The views drawn: the one from where the party stands, then, while the slide or the turn away from it plays,
     * the one it left, each with the part of the move it plays (`into-forward`, `out-turnLeft`…).
     */
    readonly shownScenes: ComputedRef<readonly ShownScene[]>
    readonly motion: Readonly<Ref<WalkMotion | null>>
    /** While a move's slide, turn or shake plays, the movement buttons stay on screen but take no press. */
    readonly isMoving: ComputedRef<boolean>
    /** What the last move did, for the message box under the view. Empty until the party moves. */
    readonly caption: ComputedRef<string>
    /** The view in words, for screen readers: what the last move did, the way faced, what lies ahead and on either side. */
    readonly description: ComputedRef<string>
    /** A movement button pressed or tapped, or a swipe: nothing while a move plays. */
    press: (command: WalkCommand) => void
    /** A movement key pressed down: it moves now, then again at a steady pace until released, one move waiting at most while one plays. */
    hold: (command: WalkCommand) => void
    release: (command: WalkCommand) => void
}

/** What the message box says a move did: which way the party stepped or turned, or what stopped it. */
function outcomeWords(command: WalkCommand, outcome: WalkOutcome): WalkOutcomeWords {
    return outcome === 'stepped' || outcome === 'turned' ? command : outcome
}

function motionOf(command: WalkCommand, outcome: WalkOutcome): WalkMotion | null {
    return outcome === 'stepped' || outcome === 'turned' ? command : outcome === 'bumped' || outcome === 'locked' ? 'bump' : null
}

/**
 * The party walking a dungeon: the view from where it stands and the way it faces, the four movement commands
 * from buttons, keys and swipes (a swipe is a press), a held key repeating at a steady pace, the slide, turn or shake each move plays,
 * its sound, and the view in words for screen readers.
 */
export function useWalk(dependencies: WalkDependencies): Walk {
    const { scheduler } = dependencies
    const walking = computed(() => {
        const snapshot = dependencies.snapshot()
        const step = snapshot.step
        const party = step.type === 'walk' ? snapshot.dungeons?.[step.dungeon.id] : undefined

        return step.type === 'walk' && party !== undefined ? { dungeon: step.dungeon, party } : null
    })
    const sight = computed(() => walking.value === null ? null : walkSight(walking.value.dungeon, walking.value.party))
    const scene = computed((): WalkScene | null => {
        if (walking.value === null || sight.value === null) {
            return null
        }
        const { dungeon, party } = walking.value
        const backgroundId = viewOf(dungeon, party.square, party.facing)

        return {
            key: `${squarePlaceText(party.square)} ${party.facing} ${(party.opened ?? []).join(' ')}`,
            pictureUrl: backgroundId === null ? null : dependencies.pictureUrl(backgroundId),
            shapes: sketchShapes(sight.value),
        }
    })
    const previousScene = shallowRef<WalkScene | null>(null)
    const motion = ref<WalkMotion | null>(null)
    const lastOutcome = ref<WalkOutcomeWords | null>(null)
    let motionEnd: ScheduledTask | undefined
    let repeat: ScheduledTask | undefined
    let heldCommand: WalkCommand | null = null
    let waiting: WalkCommand | null = null

    const caption = computed(() => lastOutcome.value === null ? '' : dependencies.messages().walkOutcome({ outcome: lastOutcome.value }))
    const description = computed(() => {
        const party = walking.value?.party
        const seen = sight.value

        if (party === undefined || seen === null) {
            return ''
        }
        const messages = dependencies.messages()
        const [here] = seen.squares

        return [
            caption.value,
            messages.walkFacing({ facing: party.facing }),
            messages.walkAhead({ kind: seen.end.kind, distance: seen.end.distance }),
            here === undefined ? '' : messages.walkSides({ left: here.left, right: here.right }),
        ].filter(sentence => sentence !== '').join(' ')
    })

    function endMotion() {
        motionEnd = undefined
        motion.value = null
        previousScene.value = null
        const next = waiting

        waiting = null

        if (next !== null) {
            run(next)
        }
    }

    function run(command: WalkCommand) {
        const before = scene.value
        const outcome = dependencies.move(command)

        if (outcome === null) {
            return
        }
        lastOutcome.value = outcomeWords(command, outcome)
        dependencies.hear(outcome)
        const played = motionOf(command, outcome)

        if (played === null || dependencies.lessMotion() || walking.value === null) {
            return
        }
        previousScene.value = played === 'bump' ? null : before
        motion.value = played
        motionEnd = scheduler.start(endMotion, MOTION_MILLISECONDS)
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

    /** Leaving the walk (a mark's scene, a way out, going back) stops the moves under way. */
    watch(() => walking.value === null, isGone => {
        if (isGone) {
            stopHolding()
            motionEnd?.cancel()
            motionEnd = undefined
            waiting = null
            motion.value = null
            previousScene.value = null
            lastOutcome.value = null
        }
    }, { flush: 'sync' })

    onScopeDispose(() => {
        stopHolding()
        motionEnd?.cancel()
    })

    const press = (command: WalkCommand) => {
        if (motion.value === null && walking.value !== null) {
            run(command)
        }
    }

    return {
        walking,
        scene,
        shownScenes: computed(() => {
            const current = scene.value
            const played = motion.value === null || motion.value === 'bump' ? null : motion.value
            const shown: ShownScene[] = current === null ? [] : [{ scene: current, motionClass: played === null ? null : `into-${played}` }]

            return previousScene.value === null || played === null ? shown : [...shown, { scene: previousScene.value, motionClass: `out-${played}` }]
        }),
        motion: readonly(motion),
        isMoving: computed(() => motion.value !== null),
        caption,
        description,
        press,
        hold: command => {
            if (heldCommand === command || walking.value === null) {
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
    }
}
