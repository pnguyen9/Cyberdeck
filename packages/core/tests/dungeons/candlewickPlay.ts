import type { PlayableStory, StoryRuntime, WalkCommand } from '../../src/index'
import { required, valueNamesOf } from './candlewickStory'

/** The check's route through the first floor: down the west corridor, through the room and its moth, to the riddle door and the stairs. */
export const UNDERCROFT_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'turnLeft', 'forward', 'forward', 'forward', 'forward', 'forward',
    'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'forward', 'forward',
]

/** The check's route through the second floor: along the top corridor, down the east side, into the Wax Warden's chamber. */
export const DEEP_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnRight',
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'forward',
]

/**
 * A detour before the first floor's route: down the west corridor past the old carving to the lamplighter's cocoon at
 * its dead end, then back to the room's door, where the check's route turns east.
 */
export const COCOON_DETOUR: readonly WalkCommand[] = [
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnLeft', 'forward', 'forward', 'forward', 'forward',
]

/** From the cocoon back up the west corridor to the room's door, facing it, as the check's route stands after its turn. */
export const BACK_FROM_COCOON: readonly WalkCommand[] = [
    'turnLeft', 'turnLeft', 'forward', 'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'turnRight',
]

/** What a playthrough met along the way. */
export interface Played {
    story: PlayableStory
    /** The buildings of the street to go into, in turn. */
    buildings: string[]
    /** The pages read, their values filled in. */
    pages: string[]
    /** The background each page was read over, by the page's text. */
    backgrounds?: Map<string, string | null>
    /** The music each page was read over, by the page's text: the track's name, `once` after it for a track played once. */
    music?: Map<string, string | null>
    /** How many moves the party's members picked in fights. */
    moves: number
    /** The values to pick, in turn, by the name of the choice's decision: the cocoon's `Free` or `Leave`, Hesper's `Salve`… */
    answers?: Record<string, string[]>
    /** The words typed at the riddle door, in turn, `candle` once none is left. */
    codes?: string[]
}

/** The shops' and the camp's choices, which loop until left: their last option, leaving, is picked unless answered. */
const LEFT_BY_DEFAULT: ReadonlySet<string> = new Set(['Purchase', 'Fitting', 'Ware', 'Outfit', 'Camp'])

/**
 * Plays every stop that is not a walk as the check does: pages read on, a fight's first option picked (each member
 * strikes), the shops left, the riddle answered `candle`, the street's next building gone into, a choice the answers
 * name answered. Stops at a walk, at the end, or at the street once no building is left to go into.
 */
export function playOn(runtime: StoryRuntime, played: Played) {
    const valueNames = valueNamesOf(played.story)
    const decisionNames = new Map(played.story.project.decisions.map(decision => [decision.id, decision.name]))

    for (let step = runtime.snapshot.step; step.type !== 'walk' && step.type !== 'end'; step = runtime.snapshot.step) {
        if (played.pages.length > 400) {
            throw new Error(`The story never reaches a walk or its end: ${played.pages.slice(-10).join(' / ')}`)
        }

        if (step.type === 'page') {
            const backgroundId = runtime.snapshot.stage.backgroundId

            played.pages.push(runtime.withValues(step.page.text))
            played.backgrounds?.set(step.page.text, played.story.project.backgrounds.find(background => background.id === backgroundId)?.name ?? null)
            played.music?.set(step.page.text, musicOf(runtime, played.story))
            runtime.next()
        } else if (step.type === 'askCode') {
            runtime.answerCode(played.codes?.shift() ?? 'candle')
        } else if (step.type === 'choice' && step.choice.streetCharacterId !== undefined) {
            const building = played.buildings.shift()

            if (building === undefined) {
                return
            }

            runtime.choose(required(step.choice.options.find(option => valueNames.get(option.valueId) === building)).id)
        } else if (step.type === 'choice') {
            const decisionName = decisionNames.get(step.choice.decisionId) ?? ''
            const answer = played.answers?.[decisionName]?.shift()
            const option = answer !== undefined
                ? step.choice.options.find(each => (valueNames.get(each.valueId) ?? each.text) === answer)
                : step.choice.options.at(LEFT_BY_DEFAULT.has(decisionName) ? -1 : 0)

            played.moves += answer === undefined && valueNames.get(option?.valueId ?? '') === 'Strike' ? 1 : 0
            runtime.choose(required(option).id)
        } else {
            throw new Error(`Unexpected stop ${step.type}`)
        }
    }
}

/** The music playing, by its name, `once` after it for a track played once. */
export function musicOf(runtime: StoryRuntime, story: PlayableStory) {
    const { musicId, musicOnce } = runtime.snapshot.stage
    const name = story.project.music.find(track => track.id === musicId)?.name

    return name === undefined ? null : `${name}${(musicOnce ?? 0) > 0 ? ' once' : ''}`
}
