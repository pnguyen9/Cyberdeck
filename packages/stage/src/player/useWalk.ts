import { computed, ref, type ComputedRef, type Ref } from 'vue'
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
import type { Scheduler } from '../ports/timers'
import { useSceneMotion, type SceneMotion, type ShownScene } from './useSceneMotion'
import { sketchShapes, walkSight, type SketchShape } from './walkSight'

/** What a move did, as the message box and screen readers say it. */
export type WalkOutcomeWords = Parameters<Messages['player']['walkOutcome']>[0]['outcome']

/** What the view shows from a square and facing: the author's picture for it, else the engine's sketch. */
export interface WalkScene {
    /** The same for the same square, facing and doors opened: the view drawn anew when it changes. */
    key: string
    pictureUrl: string | null
    shapes: SketchShape[]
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
    readonly shownScenes: ComputedRef<readonly ShownScene<WalkScene>[]>
    readonly motion: Readonly<Ref<SceneMotion | null>>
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

function motionOf(command: WalkCommand, outcome: WalkOutcome): SceneMotion | null {
    return outcome === 'stepped' || outcome === 'turned' ? command : outcome === 'bumped' || outcome === 'locked' ? 'bump' : null
}

/**
 * The party walking a dungeon: the view from where it stands and the way it faces, the four movement commands
 * from buttons, keys and swipes (a swipe is a press), a held key repeating at a steady pace, the slide, turn or shake each move plays,
 * its sound, and the view in words for screen readers.
 */
export function useWalk(dependencies: WalkDependencies): Walk {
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
    const lastOutcome = ref<WalkOutcomeWords | null>(null)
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
    const moves = useSceneMotion({
        scheduler: dependencies.scheduler,
        lessMotion: dependencies.lessMotion,
        scene: () => scene.value,
        act: command => {
            const outcome = dependencies.move(command)

            if (outcome === null) {
                return null
            }
            dependencies.hear(outcome)

            // A move onto a mark leaves the walk for its scene: coming back, the message box starts empty.
            if (walking.value === null) {
                return null
            }
            lastOutcome.value = outcomeWords(command, outcome)
            return motionOf(command, outcome)
        },
        onGone: () => {
            lastOutcome.value = null
        },
    })

    return { walking, scene, caption, description, ...moves }
}
