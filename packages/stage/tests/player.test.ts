import { afterEach, describe, expect, it } from 'vitest'
import { createRenderer, defineComponent, h, nextTick, ref, type App, type Component } from 'vue'
import type { ElementSize, ObserveSize } from '../src/app/observedSize'
import { provideObserveSize } from '../src/app/observedSize'
import { provideFullscreen } from '../src/app/fullscreen'
import { provideMediaQueries } from '../src/app/mediaQuery'
import { keyboardLayoutPlugin } from '../src/input/keyboardLayout'
import { createStorageSaveStore } from '../src/platform/storageSaveStore'
import { providePictureSurroundings } from '../src/player/pictureSurroundings'
import type { PlayerOptions } from '../src/player/playerOptions'
import { providePlayerSurroundings } from '../src/player/playerSurroundings'
import { usePlayer } from '../src/player/usePlayer'
import { defaultPlayerSettings } from '../src/settings/playerSettings'
import { createFakeTimers } from './fakeTimers'
import { fakePictureSurroundings, fakePlayerSurroundings } from './fakeSurroundings'
import { memoryStorage } from './memoryStorage'
import { storyFromText } from './storyFromText'

/** A node of the renderer below: nothing is drawn, the tree is only kept. */
interface FakeNode {
    children: FakeNode[]
    parent: FakeNode | null
}

/** Mounts components without a page: the player's presenter runs as in a component, its lifecycle hooks included. */
const { createApp } = createRenderer<FakeNode, FakeNode>({
    createElement: () => ({ children: [], parent: null }),
    createText: () => ({ children: [], parent: null }),
    createComment: () => ({ children: [], parent: null }),
    setText: () => {},
    setElementText: () => {},
    patchProp: () => {},
    insert: (child, parent) => {
        child.parent = parent
        parent.children.push(child)
    },
    remove: (child) => {
        child.parent?.children.splice(child.parent.children.indexOf(child), 1)
        child.parent = null
    },
    parentNode: (node) => node.parent,
    nextSibling: () => null,
})

const mounted: App[] = []

afterEach(() => {
    mounted.splice(0).forEach(app => app.unmount())
})

/**
 * The player mounted over the fake timers and a story, in an application giving it fake surroundings.
 * The text box is an element whose size `measureTextBox` reports, as the page's observer would.
 */
function mountPlayer(lines: string[]) {
    const timers = createFakeTimers()
    const textBox = { children: [], parent: null } as unknown as HTMLElement
    const sizeReports = new Map<HTMLElement, (size: ElementSize) => void>()
    const observeSize: ObserveSize = (element, onSize) => {
        sizeReports.set(element, onSize)
        return () => sizeReports.delete(element)
    }
    const options: PlayerOptions = {
        props: {
            story: storyFromText(lines),
            saveStore: createStorageSaveStore(() => memoryStorage(), 'test:'),
            resumeFrom: null,
            resumesFromMap: false,
            canOpenMap: false,
            canInspect: false,
            ignoresLocks: false,
            skipsUnread: false,
        },
        settings: ref({ ...defaultPlayerSettings(null), textSpeed: 0 }),
        outputs: { leave: () => {}, map: () => {}, newGame: () => {} },
        parts: { viewport: ref(null), textBox: () => textBox, quickMenu: () => undefined, stageLayers: () => null, endScreen: () => null },
    }
    let player: ReturnType<typeof usePlayer> | undefined
    const Player: Component = {
        setup() {
            player = usePlayer(options)
            return () => null
        },
    }
    const Root = defineComponent({
        setup() {
            providePlayerSurroundings(fakePlayerSurroundings(timers))
            providePictureSurroundings({ ...fakePictureSurroundings(), canvas: { drawFrame: () => {} }, scheduler: timers.scheduler })
            provideMediaQueries(() => undefined)
            provideObserveSize(observeSize)
            provideFullscreen({
                isEnabled: false,
                isActive: () => false,
                enter: () => Promise.reject(new Error('No full screen')),
                exit: () => Promise.resolve(),
                onChange: () => () => {},
                lockLandscape: () => Promise.resolve(),
            })
            return () => h(Player)
        },
    })
    const app = createApp(Root).use(keyboardLayoutPlugin(ref(null)))

    app.mount({ children: [], parent: null })
    mounted.push(app)

    if (player === undefined) {
        throw new Error('The player was not set up')
    }

    /** Reports the text box's height, as the page's observer would once it is laid out. */
    function measureTextBox(height: number) {
        sizeReports.get(textBox)?.({ width: 1664, height, contentWidth: 1664, contentHeight: height })
    }
    return { timers, player, measureTextBox }
}

describe('the player', () => {
    it('starts the game once mounted', async () => {
        const { timers, player } = mountPlayer(['Hello.', 'Next.'])

        await timers.pass(0)
        expect(player.shown.page.value?.text).toBe('Hello.')
    })

    it('stands the menu above the text box as measured', async () => {
        const { player, measureTextBox } = mountPlayer(['Hello.'])
        const below = player.layout.quickMenuBottom.value

        measureTextBox(300)
        await nextTick()
        expect(player.layout.quickMenuBottom.value).toBe(374)
        expect(below).toBeLessThan(374)
    })
})
