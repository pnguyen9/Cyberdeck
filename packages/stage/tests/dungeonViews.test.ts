import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { createDungeonViews, type ViewCanvasPort } from '../src/player/dungeonViews'
import { useDungeonView } from '../src/player/useDungeonView'
import type { WalkScene } from '../src/player/walkScene'
import { inScope } from './effectScopes'
import { createFakeTimers, type FakeTimers } from './fakeTimers'

const sceneOf = (name: string): WalkScene => ({ key: name, pictureUrl: `${name}.png`, backdropUrl: null, layers: [], darkness: 0, lightFall: null })

const viewsAround = (names: readonly string[]) => ({ here: sceneOf('here'), around: names.map(sceneOf) })

function dungeonViews() {
    const timers = createFakeTimers()
    const loaded = new Set<string>()
    const readied: string[] = []
    const keptOnly: (readonly string[])[] = []
    const windowWidth = shallowRef(800)
    const canvas: ViewCanvasPort = {
        load: url => {
            loaded.add(url)
            return Promise.resolve()
        },
        isLoaded: url => loaded.has(url),
        letGoOfOthers: urls => {
            keptOnly.push(urls)
        },
        moves: () => false,
        ready: sheet => {
            const [step] = sheet.steps

            readied.push(step?.kind === 'image' ? step.url : '')
            // Each sheet takes two steps to draw.
            return readied.length % 2 === 0
        },
        show: () => undefined,
        letGo: () => loaded.clear(),
        pixelRatio: () => 1.5,
    }

    return {
        timers, loaded, readied, keptOnly, windowWidth,
        views: createDungeonViews({ canvas, scheduler: timers.scheduler, windowWidth: () => windowWidth.value }),
    }
}

/** Passes time, then lets what loads meanwhile load. */
async function passed(timers: FakeTimers, milliseconds: number) {
    await timers.pass(milliseconds)
    await timers.pass(0)
}

describe('the views of a dungeon', () => {
    it('are drawn ahead one at a time and step by step, those asked for since taking their place', async () => {
        const { timers, readied, views } = dungeonViews()

        views.readyViews(viewsAround(['ahead', 'left', 'right']), false)
        expect(readied).toEqual([])
        await passed(timers, 20)
        expect(readied).toEqual(['ahead.png'])
        await passed(timers, 4)
        expect(readied).toEqual(['ahead.png', 'ahead.png'])
        views.readyViews(viewsAround(['behind']), false)
        await passed(timers, 20)
        await passed(timers, 4)
        await passed(timers, 100)
        expect(readied).toEqual(['ahead.png', 'ahead.png', 'behind.png', 'behind.png'])
    })

    it('are no longer drawn ahead once the game is left, their pictures let go of', async () => {
        const { timers, readied, loaded, views } = dungeonViews()

        await views.load(sceneOf('here'))
        views.readyViews(viewsAround(['ahead']), false)
        views.end()
        await timers.pass(200)
        expect(readied).toEqual([])
        expect(loaded.size).toBe(0)
    })

    it('have their files loaded all at once, and none drawn while the party moves', async () => {
        const { timers, readied, loaded, views } = dungeonViews()

        views.readyViews(viewsAround(['behind']), false)
        views.readyViews(viewsAround(['ahead', 'left']), true)
        expect([...loaded]).toEqual(['here.png', 'behind.png', 'ahead.png', 'left.png'])
        await passed(timers, 200)
        expect(readied).toEqual([])
    })

    it('keep the files of the view shown and of those one move away, and nothing more to let go of outside a walk', () => {
        const { keptOnly, views } = dungeonViews()

        views.readyViews(viewsAround(['ahead', 'left']), true)
        views.readyViews(null, false)
        expect(keptOnly).toEqual([['here.png', 'ahead.png', 'left.png']])
    })

    it('show at once when loaded, else once they are, at the size of the window in the screen’s pixels', async () => {
        const { timers, windowWidth, views } = dungeonViews()
        const scene = shallowRef(sceneOf('here'))
        const { parts } = inScope(() => useDungeonView({ scene: () => scene.value, views: () => views }))
        const shown = () => parts.value.map(part => part.kind !== 'sheet'
            ? []
            : [part.sheet.width, ...part.sheet.steps.map(step => step.kind === 'image' ? step.url : '')])

        expect(shown()).toEqual([])
        await passed(timers, 0)
        expect(shown()).toEqual([[1200, 'here.png']])
        windowWidth.value = 4000
        await timers.pass(0)
        expect(shown()).toEqual([[1600, 'here.png']])
        scene.value = sceneOf('ahead')
        await passed(timers, 0)
        expect(shown()).toEqual([[1600, 'ahead.png']])
    })
})
