import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, effectScope, shallowRef, type EffectScope } from 'vue'
import { dungeonsOf, StoryRuntime, type WalkCommand, type WalkOutcome } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { LONGEST_MOTION_MILLISECONDS, MOTION_MILLISECONDS, REPEAT_MILLISECONDS } from '../src/player/useSceneMotion'
import { useWalk } from '../src/player/useWalk'
import { scenesAround, type WalkScene } from '../src/player/walkScene'
import { walkSight } from '../src/player/walkSight'
import { walkSound } from '../src/player/walkSounds'
import { createFakeTimers } from './fakeTimers'
import { storyFromText } from './storyFromText'

/**
 * A cellar walked from S facing east: a corridor to a door, the rats R played once, a drain D the way out.
 *
 *   column 1 2 3 4 5 6
 *   row 2  # S . . + #
 *   row 3  # # . # R #
 *   row 4  # # D # . #
 */
const CELLAR = [
    '[dungeon: Cellar]',
    '# # # # # #',
    '# S . . + #',
    '# # . # R #',
    '# # D # . #',
    '# # # # # #',
    '[end]',
    '[at R: play Rats, once]',
    '[at D: way out = Drain]',
    '[view: Cellar 3,2 facing east = long-corridor]',
    '# Down',
    '[walk: Cellar from S facing east]',
    'Out by the drain.',
    '# Scene: Rats',
    'Rats!',
]

const scopes: EffectScope[] = []

afterEach(() => {
    scopes.splice(0).forEach(scope => scope.stop())
})

/** The walk presenter over a runtime at the cellar's walk, its timers driven by the test, and the sounds it asked for. */
function walkTheCellar(options: { lessMotion?: boolean; story?: readonly string[] } = {}) {
    const story = storyFromText([...options.story ?? CELLAR])
    const runtime = new StoryRuntime(story)
    const timers = createFakeTimers()
    const snapshot = shallowRef(runtime.snapshot)
    const heard: WalkOutcome[] = []
    const readied: WalkScene[] = []
    /** Whether the party was moving, each time views were readied. */
    const readiedMoving: boolean[] = []
    const scope = effectScope()

    scopes.push(scope)
    runtime.start(0)
    snapshot.value = runtime.snapshot
    const walk = scope.run(() => useWalk({
        snapshot: () => snapshot.value,
        dungeons: () => dungeonsOf(story.project),
        counters: () => story.project.counters,
        scheduler: timers.scheduler,
        lessMotion: () => options.lessMotion ?? false,
        openMenu: () => {
            runtime.openWalkMenu()
            snapshot.value = runtime.snapshot
        },
        move: (command: WalkCommand) => {
            const outcome = runtime.walk(command, true)

            snapshot.value = runtime.snapshot
            return outcome
        },
        arrive: () => {
            runtime.arrive()
            snapshot.value = runtime.snapshot
        },
        hear: outcome => heard.push(outcome),
        pictures: {
            background: backgroundId => `picture:${backgroundId}`,
            picture: () => null,
            characterName: characterId => story.project.characters.find(character => character.id === characterId)?.name ?? '',
        },
        holds: condition => runtime.holds(condition),
        readyViews: (views, isMoving) => {
            readied.splice(0, readied.length, ...views?.around ?? [])
            readiedMoving.push(isMoving)
        },
        placeNews: () => '',
        messages: () => messagesIn('en').player,
    }))

    if (walk === undefined) {
        throw new Error('The effect scope ran nothing')
    }
    const square = () => walk.walking.value?.party.square
    const facing = () => walk.walking.value?.party.facing

    return { runtime, snapshot, timers, walk, heard, readied, readiedMoving, square, facing }
}

describe('the views around the party', () => {
    it('are readied one move away, the one after the last move made again first, once the move is over', async () => {
        const { walk, readied } = walkTheCellar({ lessMotion: true })

        const [ahead] = readied

        walk.press('forward')
        expect(walk.scene.value).toEqual(ahead)
        walk.press('turnLeft')
        await nextTick()
        const [left] = readied

        walk.press('turnLeft')
        expect(walk.scene.value).toEqual(left)
    })

    it('are readied around the square moved to from the start of the move, then once it is over', async () => {
        const { walk, timers, readied, readiedMoving } = walkTheCellar()
        const [ahead] = readied

        walk.press('forward')
        await nextTick()
        expect(readiedMoving).toEqual([false, true])
        expect(readied[0]?.key).not.toBe(ahead?.key)
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(readiedMoving).toEqual([false, true, false])
    })
})

describe('the walk presenter', () => {
    it('steps and turns, sounding each move and playing its slide or turn, the buttons taking no press meanwhile', async () => {
        const { walk, timers, heard, square, facing } = walkTheCellar()

        walk.press('forward')
        expect(square()).toEqual({ column: 3, row: 2 })
        expect(walk.motion.value).toBe('forward')
        expect(walk.isMoving.value).toBe(true)
        expect(walk.shownScenes.value.map(shown => [shown.scene.key.slice(0, 8), shown.motionClass]))
            .toEqual([['3,2 east', 'into-forward'], ['2,2 east', 'out-forward']])
        walk.press('forward')
        expect(square()).toEqual({ column: 3, row: 2 })
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(walk.isMoving.value).toBe(false)
        expect(walk.shownScenes.value.map(shown => shown.motionClass)).toEqual([null])
        walk.press('turnRight')
        expect(facing()).toBe('south')
        expect(walk.motion.value).toBe('turnRight')
        expect(heard).toEqual(['stepped', 'turned'])
    })

    it('shakes on a bump, opens a door with a press, and says each in the message box', async () => {
        const { walk, timers, heard, square } = walkTheCellar()

        walk.press('turnLeft')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('turnLeft')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('forward')
        expect(walk.motion.value).toBe('bump')
        expect(walk.caption.value).toBe('You bump into the wall.')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('turnRight')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('turnRight')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.press('forward')
        expect(square()).toEqual({ column: 4, row: 2 })
        expect(walk.caption.value).toBe('The door opens.')
        expect(walk.motion.value).toBeNull()
        expect(heard).toContain('opened')
    })

    it('repeats a held key at a steady pace, one move waiting at most while one plays, and stops on release', async () => {
        const { walk, timers, square } = walkTheCellar()

        walk.hold('forward')
        expect(square()).toEqual({ column: 3, row: 2 })
        await timers.pass(MOTION_MILLISECONDS)
        walk.settle('into-forward')
        await timers.pass(REPEAT_MILLISECONDS - MOTION_MILLISECONDS)
        expect(square()).toEqual({ column: 4, row: 2 })
        walk.release('forward')
        await timers.pass(REPEAT_MILLISECONDS * 3)
        expect(square()).toEqual({ column: 4, row: 2 })
        expect(timers.waitingCount()).toBe(0)
    })

    it('plays a move asked by a key during a move once it is over', async () => {
        const { walk, timers, facing } = walkTheCellar()

        walk.hold('turnRight')
        walk.release('turnRight')
        walk.hold('turnLeft')
        expect(facing()).toBe('south')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(facing()).toBe('east')
    })

    it('replaces each view at once with less motion', () => {
        const { walk, square } = walkTheCellar({ lessMotion: true })

        walk.press('forward')
        walk.press('forward')
        expect(square()).toEqual({ column: 4, row: 2 })
        expect(walk.motion.value).toBeNull()
    })

    it('shows the author’s picture for a square and facing, and the engine’s sketch elsewhere', () => {
        const { walk, runtime } = walkTheCellar({ lessMotion: true })
        const corridor = runtime.snapshot.step.type === 'walk' ? runtime.snapshot.step.dungeon.views?.[0]?.backgroundId : undefined

        expect(walk.scene.value?.pictureUrl).toBeNull()
        expect(walk.scene.value?.layers.map(layer => layer.kind)).toEqual(['sketch'])
        walk.press('forward')
        expect(walk.scene.value?.pictureUrl).toBe(`picture:${String(corridor)}`)
    })

    it('tells screen readers the way faced, what lies ahead and on either side, and what the move did', () => {
        const { walk } = walkTheCellar({ lessMotion: true })

        expect(walk.description.value).toBe('Facing east. A door 3 squares ahead. A wall on the left, a wall on the right.')
        walk.press('forward')
        expect(walk.description.value).toBe('You step forward. Facing east. A door 2 squares ahead. A wall on the left, a way on the right.')
    })

    it('tells screen readers what the light makes out: a dim square once light enough, and in the dark what stands within reach', () => {
        const toldBy = (candle: string) => walkTheCellar({
            story: [`[counter: Candle = ${candle}]`, ...CELLAR.map(line => line === '[dungeon: Cellar]' ? '[dungeon: Cellar, seeing {Candle} squares]' : line)],
        }).walk

        expect(toldBy('2.40').description.value).toContain('A door 3 squares ahead.')
        expect(toldBy('2.10').description.value).toContain('The way goes on as far as you can see.')
        const dark = toldBy('0')

        expect(dark.description.value)
            .toBe('Facing east. Too dark to see beyond arm’s reach. The way goes on as far as you can see. A wall on the left, a wall on the right.')
        dark.press('turnLeft')
        expect(dark.description.value).toContain('Too dark to see beyond arm’s reach. A wall just ahead. A wall on the left, a way on the right.')
    })

    it('tells screen readers what stands in the square the party stands on', () => {
        const { walk } = walkTheCellar({
            lessMotion: true,
            story: ['[dungeon: Shed]', '# # # # #', '# B . D #', '# # # # #', '[end]', '[at B: show barrel]', '[at D: way out = Door]', '# In',
                '[walk: Shed from B facing east]'],
        })

        expect(walk.description.value).toBe('Facing east. A wall 3 squares ahead. A wall on the left, a wall on the right. Here, where you stand: barrel.')
    })

    it('stops moving as a mark’s scene takes over, and takes no move until the walk comes back', async () => {
        const { walk, timers, runtime, square } = walkTheCellar()

        walk.hold('forward')

        for (let repeat = 0; repeat < 3; repeat++) {
            await timers.pass(MOTION_MILLISECONDS)
            walk.settle('into-forward')
            await timers.pass(REPEAT_MILLISECONDS - MOTION_MILLISECONDS)
        }
        walk.release('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(square()).toEqual({ column: 5, row: 2 })
        walk.press('turnRight')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.hold('forward')
        expect([runtime.snapshot.step.type, walk.motion.value, square()]).toEqual(['walk', 'forward', { column: 5, row: 3 }])
        walk.settle('into-forward')
        expect(runtime.snapshot.step.type).toBe('page')
        expect(walk.walking.value).toBeNull()
        expect(walk.isMoving.value).toBe(false)
        walk.press('forward')
        expect(runtime.snapshot.step.type).toBe('page')
        expect(square()).toBeUndefined()
        expect(timers.waitingCount()).toBe(0)
    })

    it('comes back from a mark’s scene with the message box empty', async () => {
        const { walk, timers, runtime, snapshot, square } = walkTheCellar()

        for (const command of ['forward', 'forward', 'forward', 'forward', 'turnRight'] as const) {
            walk.press(command)
            await timers.pass(LONGEST_MOTION_MILLISECONDS)
        }
        walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(runtime.snapshot.step.type).toBe('page')
        runtime.next()
        snapshot.value = runtime.snapshot
        expect(square()).toEqual({ column: 5, row: 3 })
        expect(walk.caption.value).toBe('')
    })

    it('sees as far behind a mark’s scene as on the walk, by the counter’s starting value in whole squares', async () => {
        for (const candle of ['3', '3.00']) {
            const story = CELLAR.map(line => line === '[dungeon: Cellar]' ? '[dungeon: Cellar, seeing {Candle} squares]' : line)
            const { walk, timers, runtime } = walkTheCellar({ story: [`[counter: Candle = ${candle}]`, ...story] })

            expect(walk.underWay.value?.sight).toBe(3)

            for (const command of ['forward', 'forward', 'forward', 'forward', 'turnRight', 'forward'] as const) {
                walk.press(command)
                await timers.pass(LONGEST_MOTION_MILLISECONDS)
            }
            expect(runtime.snapshot.step.type).toBe('page')
            expect(walk.underWay.value?.sight).toBe(3)
        }
    })
})

describe('a locked door bumped into', () => {
    it('plays a locked door’s scene with no shake, and shakes at a locked door without one', () => {
        const door = (mark: string) => [
            '[decision: Riddle = right | wrong]', '[dungeon: Gate]', '# # # #', '# S R #', '# # # #', '[end]', mark,
            '# In', '[walk: Gate from S facing east]', '# Scene: Face', 'Who goes?',
        ]
        const asking = walkTheCellar({ story: door('[at R: door, locked until Riddle is right, play Face]') })

        asking.walk.press('forward')
        expect(asking.runtime.snapshot.step).toMatchObject({ type: 'page', page: { text: 'Who goes?' } })
        expect(asking.walk.motion.value).toBeNull()

        const silent = walkTheCellar({ story: door('[at R: door, locked until Riddle is right]') })

        silent.walk.press('forward')
        expect(silent.walk.motion.value).toBe('bump')
    })

    it('starts the walk its scene leads to still and silent, a key held stopping there', async () => {
        const { walk, timers, runtime } = walkTheCellar({ story: [
            '[decision: Key = Found | Lost]', '[dungeon: Gate]', '# # # #', '# S R #', '# # # #', '[end]', '[at R: door, locked until Key is Found, play Fall]',
            '[dungeon: Pit]', '# # # #', '# S . #', '# # # #', '[end]',
            '# In', '[walk: Gate from S facing east]', '# Scene: Fall', '[walk: Pit from S facing east]',
        ] })

        walk.hold('forward')
        expect(runtime.snapshot.step).toMatchObject({ type: 'walk', dungeon: { name: 'Pit' } })
        expect([walk.motion.value, walk.caption.value]).toEqual([null, ''])
        await timers.pass(2 * REPEAT_MILLISECONDS)
        expect(Object.values(runtime.snapshot.dungeons ?? {}).at(-1)?.square).toEqual({ column: 2, row: 2 })
    })
})

describe('the end of a move', () => {
    it('ends a move as the view coming in or the frame’s shake ends, or after the longest wait, a move waiting then playing', async () => {
        const { walk, timers, facing } = walkTheCellar()

        walk.press('turnRight')
        walk.hold('turnLeft')
        walk.release('turnLeft')
        walk.settle('out-turnRight')
        walk.settle(null)
        walk.settle('into-turnLeft')
        expect([facing(), walk.motion.value]).toEqual(['south', 'turnRight'])
        walk.settle('into-turnRight')
        expect([facing(), walk.motion.value]).toEqual(['east', 'turnLeft'])
        walk.settle('into-turnLeft')
        expect(walk.isMoving.value).toBe(false)
        walk.press('turnLeft')
        walk.settle('into-forward')
        expect(walk.motion.value).toBe('turnLeft')
        walk.settle('into-turnLeft')
        walk.press('forward')
        expect(walk.motion.value).toBe('bump')
        walk.settle('bump')
        expect(walk.isMoving.value).toBe(false)
        walk.press('turnRight')
        await timers.pass(LONGEST_MOTION_MILLISECONDS - 1)
        expect(walk.isMoving.value).toBe(true)
        await timers.pass(1)
        expect(walk.isMoving.value).toBe(false)
        expect(timers.waitingCount()).toBe(0)
    })
})

describe('the views readied around the party', () => {
    it('leave out a move that keeps the party where it stands: into a wall, or at a door locked until a condition', () => {
        const story = storyFromText([
            '[dungeon: Vault]',
            '# # # #',
            '# S L #',
            '# # # #',
            '[end]',
            '[at L: door, locked until Key is Found]',
            '[decision: Key = Lost | Found]',
            '[view: Vault 2,2 facing east = locked-door]',
            '[view: Vault 2,2 facing north = north-wall]',
            '[view: Vault 2,2 facing south = south-wall]',
            '# Down',
            '[walk: Vault from S facing east]',
        ])
        const runtime = new StoryRuntime(story)

        runtime.start(0)
        const { step, dungeons } = runtime.snapshot
        const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

        if (step.type !== 'walk' || party === undefined) {
            throw new Error('The story does not start at its walk')
        }
        const asked: string[] = []
        const pictures = {
            background: (backgroundId: string) => {
                asked.push(backgroundId)
                return `picture:${backgroundId}`
            },
            picture: () => null,
            characterName: () => '',
        }

        // Turning left and right only: stepping back into the wall or at the locked door leaves the party where it stands.
        expect(scenesAround({ dungeon: step.dungeon, party, sight: step.sight, sightFraction: step.sightFraction }, pictures, () => false)).toHaveLength(2)
        expect(asked).toHaveLength(2)
        // With the key found, the door opens: the view from its doorway is readied too.
        expect(scenesAround({ dungeon: step.dungeon, party, sight: step.sight, sightFraction: step.sightFraction }, pictures, () => true)).toHaveLength(3)
    })
})

describe('what the party sees along its lane', () => {
    it('sees to the wall or door ending it, as far as its sight, with what stands on each side', () => {
        const runtime = new StoryRuntime(storyFromText(CELLAR))

        runtime.start(0)
        const { step, dungeons } = runtime.snapshot
        const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined

        if (step.type !== 'walk' || party === undefined) {
            throw new Error('The cellar starts with a walk')
        }
        const sight = walkSight(step.dungeon, party, step.sight)

        expect(sight.end).toEqual({ distance: 3, kind: 'door' })
        expect(sight.squares.map(square => [square.left, square.right])).toEqual([['wall', 'wall'], ['wall', 'open'], ['wall', 'wall']])
        // Past the open door, the corridor goes on beyond sight.
        expect(walkSight(step.dungeon, { ...party, opened: ['5,2'] }, step.sight).end).toEqual({ distance: 3, kind: 'open' })
        expect(walkSight(step.dungeon, party, 1)).toEqual({ squares: [{ distance: 0, left: 'wall', right: 'wall' }], end: { distance: 1, kind: 'open' } })
        expect(walkSight(step.dungeon, party, 0)).toEqual({ squares: [], end: { distance: 0, kind: 'open' } })
    })

    it('says a square’s line in the message box in place of what the move did, until the party moves again', async () => {
        const story = CELLAR.map(line => line.replace('# S . . + #', '# S . W + #'))
        const { walk, timers } = walkTheCellar({ story: [...story.slice(0, 7), '[at W: "Wax on the floor."]', ...story.slice(7)] })

        walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(walk.caption.value).toBe('You step forward.')
        walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(walk.caption.value).toBe('Wax on the floor.')
        walk.press('turnLeft')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(walk.caption.value).not.toBe('Wax on the floor.')
    })
})

describe('the sounds of a walk', () => {
    it('plays the dungeon’s own sound for a moment it gives one, and nothing otherwise or for a turn', () => {
        const dungeon = { sounds: { step: 'footstep', door: 'creak' } }

        expect(walkSound('stepped', dungeon)).toBe('footstep')
        expect(walkSound('opened', dungeon)).toBe('creak')
        expect(walkSound('locked', dungeon)).toBeNull()
        expect(walkSound('opened', {})).toBeNull()
        expect(walkSound('turned', dungeon)).toBeNull()
    })

    it('comes back from the walk\'s menu with the message box empty', async () => {
        const story = CELLAR.map(line => line === '[walk: Cellar from S facing east]' ? '[walk: Cellar from S facing east, menu Camp]' : line)
        const { walk, timers, runtime, snapshot } = walkTheCellar({ story: [...story, '# Scene: Camp', 'The party rests.'] })

        walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(walk.caption.value).toBe('You step forward.')
        walk.openMenu()
        runtime.next()
        snapshot.value = runtime.snapshot
        expect(walk.walking.value).not.toBeNull()
        expect(walk.caption.value).toBe('')
    })

    it('opens the walk\'s menu where it has one, not while a move plays, and comes back where the party stood', async () => {
        const story = CELLAR.map(line => line === '[walk: Cellar from S facing east]' ? '[walk: Cellar from S facing east, menu Camp]' : line)
        const { walk, timers, runtime, snapshot, square } = walkTheCellar({ story: [...story, '# Scene: Camp', 'The party rests.'] })

        expect(walk.hasMenu.value).toBe(true)
        walk.press('forward')
        walk.openMenu()
        expect(walk.walking.value).not.toBeNull()
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        walk.openMenu()
        expect(walk.walking.value).toBeNull()
        expect(walk.hasMenu.value).toBe(false)
        runtime.next()
        snapshot.value = runtime.snapshot
        expect(square()).toEqual({ column: 3, row: 2 })
    })
})
