import { computed, ref, watch, type ComputedRef } from 'vue'
import {
    DARK_REACH,
    amountIn,
    dungeonSightReach,
    squaresMadeOut,
    type Counter,
    type PlayerSnapshot,
    type StoredCondition,
    type StoredDungeon,
    type WalkCommand,
    type WalkOutcome,
} from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { Scheduler } from '../ports/timers'
import type { DungeonViews } from './dungeonViews'
import { useSceneMotion, type SceneMotion, type SceneMotionPlayer } from './useSceneMotion'
import { drawnSight, scenesAround, walkScene, type Walking, type WalkPictures, type WalkScene } from './walkScene'
import { walkSight } from './walkSight'
import { viewLayers, type ViewLayer } from './wallView'

/** What a move did, as the message box and screen readers say it. */
export type WalkOutcomeWords = Parameters<Messages['player']['walkOutcome']>[0]['outcome']

export type WalkMessages = Pick<Messages['player'], 'walkFacing' | 'walkAhead' | 'walkSides' | 'walkOutcome' | 'walkStanding' | 'walkDark'>

export interface WalkDependencies {
    snapshot: () => PlayerSnapshot
    /** The story's dungeons, among which the one a scene played from a walk leaves the party in. */
    dungeons: () => readonly StoredDungeon[]
    /** The story's counters, one of which may give how far the party sees: `seeing {Candle} squares`. */
    counters: () => readonly Counter[]
    scheduler: Scheduler
    /** With less motion, each view replaces the last at once. */
    lessMotion: () => boolean
    /**
     * Plays a command of the walk through the runtime and shows where the story stands: what it did, null when no walk is
     * shown. The scene or the way out of a square it steps onto waits for `arrive`, so that the party is seen reaching it.
     */
    move: (command: WalkCommand) => WalkOutcome | null
    /** Plays what the mark reached holds back, if anything, once the move's motion is over. */
    arrive: () => void
    /** Plays the walk's menu scene, `[walk: …, menu Camp]`, through the runtime. */
    openMenu: () => void
    /** Plays the dungeon's own sound for what a move did, if it gives one: a walk is silent by default. */
    hear: (outcome: WalkOutcome, dungeon: StoredDungeon) => void
    /** The files the views are drawn from. */
    pictures: WalkPictures
    /** Whether a condition holds where the story stands: a door locked until it opens once it does, a picture standing only if it does shows while it does. */
    holds: (condition: StoredCondition) => boolean
    /**
     * Loads the views' files at once and, unless the party is moving, draws those one move away in turn: each then shows
     * the moment it is needed. Null while no walk waits for a move.
     */
    readyViews: DungeonViews['readyViews']
    /** The place's name, told after the move that brought the party there (`useWalkPlace`); else empty. */
    placeNews: () => string
    messages: () => WalkMessages
}

export interface Walk extends SceneMotionPlayer<WalkScene> {
    /** The dungeon walked and where the party stands, during a walk. Null at any other stop. */
    readonly walking: ComputedRef<Walking | null>
    /**
     * The walk under way: at a walk, or at any stop of a scene played from it (a mark's, its menu's), the party still in
     * the dungeon. Null outside a walk and at the story's end.
     */
    readonly underWay: ComputedRef<Walking | null>
    /** The view from where the party stands, during a walk and the scenes it plays. Null outside a walk. */
    readonly scene: ComputedRef<WalkScene | null>
    /**
     * What the message box under the view says: the line the square stepped onto says, else what the last move did.
     * Empty until the party moves.
     */
    readonly caption: ComputedRef<string>
    /**
     * The view in words, for screen readers: what the last move did, the place's name when it changed, the way faced,
     * what lies ahead and on either side, and the pictures standing in the squares seen.
     */
    readonly description: ComputedRef<string>
    /** The walk shown has a menu, `[walk: …, menu Camp]`, which its Menu button and its key open. */
    readonly hasMenu: ComputedRef<boolean>
    /** Opens the walk's menu: nothing while a move plays. */
    openMenu: () => void
}

/** What the message box says a move did: which way the party stepped or turned, or what stopped it. */
function outcomeWords(command: WalkCommand, outcome: WalkOutcome): WalkOutcomeWords {
    return outcome === 'stepped' || outcome === 'turned' ? command : outcome
}

function motionOf(command: WalkCommand, outcome: WalkOutcome): SceneMotion | null {
    return outcome === 'stepped' || outcome === 'turned' ? command : outcome === 'bumped' || outcome === 'locked' ? 'bump' : null
}

/**
 * What the party sees, in words: the way it faces, what ends its lane and stands on either side of it, and the
 * pictures standing in the squares of its lane and those beside it, nearest first; in the dark, that it is dark and
 * what stands within reach, no picture made out.
 */
function sightWords(
    { dungeon, party, sight, sightFraction }: Walking,
    layers: readonly ViewLayer[],
    messages: WalkMessages,
    pictures: WalkPictures,
): string[] {
    const facing = messages.walkFacing({ facing: party.facing })

    const madeOut = squaresMadeOut({ squares: sight, fraction: sightFraction })
    const isDark = madeOut === 0
    const seen = walkSight(dungeon, party, Math.max(madeOut, DARK_REACH))
    const [here] = seen.squares
    const standing = isDark ? [] : layers
        .flatMap(layer => layer.type === 'object' && Math.abs(layer.lane) <= 1 && layer.depth < seen.end.distance ? [layer] : [])
        .reverse()
        .map(layer => messages.walkStanding({
            name: pictures.characterName(layer.characterId),
            side: layer.lane < 0 ? 'left' : layer.lane > 0 ? 'right' : layer.depth === 0 ? 'here' : 'ahead',
            distance: layer.depth,
        }))

    return [
        facing,
        isDark ? messages.walkDark : '',
        messages.walkAhead({ kind: seen.end.kind, distance: seen.end.distance }),
        here === undefined ? '' : messages.walkSides({ left: here.left, right: here.right }),
        ...standing,
    ]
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

        return step.type === 'walk' && party !== undefined ? { dungeon: step.dungeon, party, sight: step.sight, sightFraction: step.sightFraction } : null
    })
    const underWay = computed((): Walking | null => {
        const snapshot = dependencies.snapshot()

        if (walking.value !== null || snapshot.step.type === 'end') {
            return walking.value
        }
        const dungeon = dependencies.dungeons().find(candidate => snapshot.dungeons?.[candidate.id]?.walkId !== undefined)
        const party = dungeon === undefined ? undefined : snapshot.dungeons?.[dungeon.id]

        if (dungeon === undefined || party === undefined) {
            return null
        }
        const reach = dungeonSightReach(dungeon, counterId => amountIn(dependencies.counters(), snapshot.counters, counterId))

        return { dungeon, party, sight: reach.squares, sightFraction: reach.fraction }
    })
    /** The layers of the view from where the party stands, which the view draws and the screen readers' words tell. */
    const layers = computed(() => underWay.value === null ? [] : viewLayers(
        underWay.value.dungeon,
        underWay.value.party,
        drawnSight(underWay.value),
        dependencies.holds,
    ))
    const scene = computed((): WalkScene | null => underWay.value === null ? null : walkScene(underWay.value, layers.value, dependencies.pictures))
    let lastCommand: WalkCommand | undefined
    const lastOutcome = ref<WalkOutcomeWords | null>(null)
    const caption = computed(() => {
        const step = dependencies.snapshot().step
        const line = step.type === 'walk' ? step.line : undefined

        return line ?? (lastOutcome.value === null ? '' : dependencies.messages().walkOutcome({ outcome: lastOutcome.value }))
    })
    const description = computed(() => {
        const sentences = walking.value === null
            ? []
            : [caption.value, dependencies.placeNews(), ...sightWords(walking.value, layers.value, dependencies.messages(), dependencies.pictures)]

        return sentences.filter(sentence => sentence !== '').join(' ')
    })
    const moves = useSceneMotion({
        scheduler: dependencies.scheduler,
        lessMotion: dependencies.lessMotion,
        scene: () => scene.value,
        act: command => {
            const dungeon = walking.value?.dungeon
            const outcome = dependencies.move(command)

            if (outcome === null || dungeon === undefined) {
                return null
            }
            dependencies.hear(outcome, dungeon)
            lastCommand = command

            if (walking.value === null) {
                return null
            }

            // A locked door's scene led straight into another walk: that one starts still, nothing said yet.
            if (walking.value.dungeon !== dungeon) {
                lastOutcome.value = null
                moves.stopMoving()
                return null
            }
            lastOutcome.value = outcomeWords(command, outcome)
            return motionOf(command, outcome)
        },
        onSettled: () => {
            const dungeon = walking.value?.dungeon

            dependencies.arrive()

            // A key still held walks on past a scene that showed nothing, never into another walk or once a scene is over.
            if (walking.value === null || walking.value.dungeon !== dungeon) {
                moves.stopMoving()
            }
        },
        onGone: () => {
            lastOutcome.value = null
        },
    })

    // A scene the walk plays (a mark's, a step's draw, its menu's) takes over: coming back, the message box starts empty.
    watch(() => walking.value === null, isAway => {
        if (isAway) {
            lastOutcome.value = null
        }
    }, { flush: 'sync' })

    // The files of the views one move away load as soon as the party's place is known, even in the middle of a move; the
    // views are drawn while this one stands still, so that drawing them never slows a move down.
    watch([() => walking.value === null ? null : scene.value?.key, moves.isMoving], ([key, isMoving]) => {
        const here = key == null ? null : scene.value

        dependencies.readyViews(here === null || walking.value === null ? null : {
            here,
            around: scenesAround(walking.value, dependencies.pictures, dependencies.holds, lastCommand),
        }, isMoving)
    }, { immediate: true })

    const hasMenu = computed(() => {
        const step = dependencies.snapshot().step

        return walking.value !== null && step.type === 'walk' && step.walk.menuSceneId !== undefined
    })

    return {
        walking,
        underWay,
        scene,
        caption,
        description,
        ...moves,
        hasMenu,
        openMenu: () => {
            if (hasMenu.value && !moves.isMoving.value) {
                dependencies.openMenu()
            }
        },
    }
}
