import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { emptyProgress, exploreStory, type MapNode, type ProgressData, type SaveData } from '@cyberdeck/core'
import type { InputBinding } from '../src/input/bindings'
import type { MapSide, ScrollPosition } from '../src/map/mapLayout'
import type { MapScroll } from '../src/map/mapScreen'
import { useMapView, type CardKeyPress } from '../src/map/useMapView'
import { inScope, stopScopes } from './effectScopes'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)

/** Mood is tested again at the door, which leads to one of two endings. */
const STORY = storyFromText([
    '[choice: Mood]', '> Smile = Happy', '> Frown = Sad',
    '[choice: Door]', '> Open = Open', '> Leave = Leave',
    '[if: Door is Open]', '[if: Mood is Happy]', 'A party!', '[ending: Party]', '[end]', 'Empty.', '[ending: Empty]', '[end]',
    'You leave.',
])
const EXPLORED = exploreStory(STORY, () => 0).progress

/** The map over a fake screen, which records what the presenter asks of it. */
function mapViewOver(options: { progress?: ProgressData; isEveryPath?: boolean; ignoresLocks?: boolean } = {}) {
    const progress = ref(options.progress ?? EXPLORED)
    const time = { now: 0 }
    const scroll = ref<MapScroll | null>({ left: 0, top: 0, width: 1000, height: 600, scrollWidth: 3000, scrollHeight: 2000 })
    const moreAt = ref<Record<MapSide, boolean>>({ left: false, right: true, up: false, down: false })
    const asked: string[] = []
    const played: SaveData[] = []
    const closeInputs: InputBinding[] = [{ type: 'key', code: 'KeyM' }]
    const lessMotion = ref(false)
    const isFocusFree = ref(true)
    const view = inScope(() => useMapView({
        story: () => STORY,
        progress: () => progress.value,
        ignoresLocks: () => options.ignoresLocks ?? false,
        isEveryPath: () => options.isEveryPath ?? false,
        closeInputs: () => closeInputs,
        hasMoreAt: side => moreAt.value[side],
        lessMotion: () => lessMotion.value,
        clock: { now: () => time.now },
        screen: {
            scroll: () => scroll.value,
            scrollTo: (position: ScrollPosition, isSmooth) =>
                asked.push(`scroll ${String(position.left)},${String(position.top)}${isSmooth ? ' smoothly' : ''}`),
            focusCard: key => asked.push(`focus ${key}`),
            revealCard: (key, isSmooth) => asked.push(`reveal ${key}${isSmooth ? ' smoothly' : ''}`),
            isFocusFree: () => isFocusFree.value,
        },
        play: save => played.push(save),
        close: () => asked.push('close'),
    }))

    return { view, progress, time, scroll, moreAt, asked, played, lessMotion, isFocusFree }
}

const keyPress = (code: string, press: Partial<CardKeyPress> = {}): CardKeyPress =>
    ({ code, isCtrl: false, isAltOrShift: false, isOnCard: true, ...press })
const pointNamed = (nodes: readonly MapNode[], name: string) =>
    nodes.find(node => node.type === 'point' && node.decisionName === name) as Extract<MapNode, { type: 'point' }>

describe('the map view', () => {
    it('lays the map out, with the Tab stop on the first card until another is focused', () => {
        const { view } = mapViewOver()
        const nodes = view.map.value.nodes
        const mood = pointNamed(nodes, 'Mood')
        const door = pointNamed(nodes, 'Door')

        expect(view.layout.value.positions.get(mood.key)).toEqual({ x: 24, y: 24 })
        expect(view.tabStop.value).toBe(mood.key)
        expect(view.tabIndexOf(door)).toBe(-1)
        view.chooseCard(door.key)
        expect(view.tabIndexOf(door)).toBe(0)
        expect(view.tabIndexOf(mood)).toBe(-1)
    })

    it('makes the lines of an option pointed at, or of a card focused, stand out', () => {
        const { view } = mapViewOver()
        const mood = pointNamed(view.map.value.nodes, 'Mood')

        expect(view.highlightedCurves.value).toEqual([])
        view.highlightOption(mood.key, mood.options[0]?.optionId ?? '')
        expect(view.highlightedCurves.value.map(curve => curve.option)).toEqual([`${mood.key}/${mood.options[0]?.optionId ?? ''}`])
        view.clearHighlight()
        view.focusCardShown(mood.key)
        expect(view.highlightedCurves.value.length).toBe(2)
        expect(view.layout.value.curves.filter(view.isHighlighted).length).toBe(2)
        view.focusCardShown(null)
        expect(view.highlightedCurves.value).toEqual([])
    })

    it('labels the lines that have a label, in bold while their line stands out', () => {
        const { view } = mapViewOver()
        const mood = pointNamed(view.map.value.nodes, 'Mood')
        const labelled = view.layout.value.curves.filter(curve => curve.label !== null)

        expect(labelled.length).toBeGreaterThan(0)
        expect(view.curveLabels.value.map(label => label.text)).toEqual(labelled.map(curve => curve.label?.text))
        expect(view.curveLabels.value.some(label => label.isHighlighted)).toBe(false)
        view.focusCardShown(mood.key)
        expect(view.curveLabels.value.filter(label => label.isHighlighted).map(label => label.key))
            .toEqual(labelled.filter(curve => curve.from === mood.key).map(curve => curve.key))
    })

    it('shows a point\'s values until its button is pressed again: every value on the map of every path', () => {
        const played = mapViewOver()
        const door = pointNamed(played.view.map.value.nodes, 'Door')

        expect(played.view.values.value.get(door.key)).toEqual([])
        const everyPath = mapViewOver({ isEveryPath: true })

        expect(everyPath.view.values.value.get(door.key)?.[0]?.name).toBe('Mood')
        everyPath.view.toggleValues(door.key)
        expect(everyPath.view.valuesShownOf.value).toBe(door.key)
        everyPath.view.toggleValues(door.key)
        expect(everyPath.view.valuesShownOf.value).toBeNull()
        everyPath.view.toggleValues(door.key)
        everyPath.view.hideValues()
        expect(everyPath.view.valuesShownOf.value).toBeNull()
    })
})

describe('the map view, moving the focus', () => {
    it('moves the focus with the arrows, scrolling smoothly unless motion is reduced', () => {
        const { view, asked, lessMotion } = mapViewOver()
        const nodes = view.map.value.nodes
        const mood = pointNamed(nodes, 'Mood')
        const door = pointNamed(nodes, 'Door')

        expect(view.pressCardKey(mood, keyPress('ArrowRight'))).toBe('used')
        expect(asked).toEqual([`focus ${door.key}`, `reveal ${door.key} smoothly`])
        lessMotion.value = true
        asked.length = 0
        expect(view.pressCardKey(door, keyPress('ArrowLeft'))).toBe('used')
        expect(asked).toEqual([`focus ${mood.key}`, `reveal ${mood.key}`])
        asked.length = 0
        expect(view.pressCardKey(mood, keyPress('ArrowLeft'))).toBe('used')
        expect(view.pressCardKey(mood, keyPress('ArrowLeft', { isAltOrShift: true }))).toBe('unused')
        expect(asked).toEqual([])
    })

    it('goes Home to the map\'s start and End to its last column', () => {
        const { view, asked } = mapViewOver()
        const nodes = view.map.value.nodes
        const mood = pointNamed(nodes, 'Mood')

        expect(view.pressCardKey(mood, keyPress('End'))).toBe('used')
        const lastColumn = view.map.value.columnCount - 1
        const lastCard = nodes.filter(node => node.column === lastColumn).sort((first, second) => first.row - second.row)[0]

        expect(asked).toEqual([`scroll 2000,${String(view.layout.value.lastColumnScrollTop)} smoothly`, `focus ${lastCard?.key ?? ''}`])
        asked.length = 0
        expect(view.pressCardKey(mood, keyPress('Home'))).toBe('used')
        expect(asked).toEqual(['scroll 0,0 smoothly', `focus ${mood.key}`])
        expect(view.pressCardKey(mood, keyPress('Home', { isCtrl: true }))).toBe('unused')
    })

    it('turns pages, a quick turn going on from where the last one was going, the focus following', () => {
        const { view, asked, time, scroll } = mapViewOver()
        const door = pointNamed(view.map.value.nodes, 'Door')

        expect(view.pageSides.value).toEqual(['right'])
        view.turnPage('right')
        expect(asked).toEqual(['scroll 420,0 smoothly', `focus ${door.key}`])
        asked.length = 0
        time.now = 300
        view.turnPage('right')
        expect(asked[0]).toBe('scroll 840,0 smoothly')
        asked.length = 0
        time.now = 1000
        view.turnPage('right')
        expect(asked[0]).toBe('scroll 420,0 smoothly')
        asked.length = 0
        time.now = 1100
        view.forgetTurn()
        expect(view.pressCardKey(door, keyPress('ArrowLeft', { isCtrl: true }))).toBe('used')
        expect(asked[0]).toBe('scroll 0,0 smoothly')
        asked.length = 0
        scroll.value = null
        view.turnPage('right')
        expect(asked).toEqual([])
    })

    it('takes the focus once the map is drawn, unless something else has it', async () => {
        const empty = mapViewOver({ progress: emptyProgress(STORY) })

        empty.progress.value = EXPLORED
        await nextTick()
        await nextTick()
        const tabStop = empty.view.tabStop.value ?? ''

        expect(empty.asked).toEqual([`focus ${tabStop}`, `reveal ${tabStop}`])
        const busy = mapViewOver({ progress: emptyProgress(STORY) })

        busy.isFocusFree.value = false
        busy.progress.value = EXPLORED
        await nextTick()
        await nextTick()
        expect(busy.asked).toEqual([`reveal ${tabStop}`])
        busy.asked.length = 0
        busy.view.revealTabStop()
        expect(busy.asked).toEqual([`reveal ${tabStop}`])
    })
})

describe('the map view, closing and playing', () => {
    it('closes on Escape from a card, and goes back to the card from its buttons', () => {
        const { view, asked } = mapViewOver()
        const mood = pointNamed(view.map.value.nodes, 'Mood')

        expect(view.pressCardKey(mood, keyPress('Escape', { isOnCard: false }))).toBe('kept')
        expect(asked).toEqual([`focus ${mood.key}`])
        expect(view.pressCardKey(mood, keyPress('Escape'))).toBe('kept')
        expect(asked).toEqual([`focus ${mood.key}`, 'close'])
    })

    it('plays from a card with Enter, unless the point is where the story goes only forward', () => {
        const { view, played } = mapViewOver()
        const nodes = view.map.value.nodes
        const mood = pointNamed(nodes, 'Mood')

        expect(view.pressCardKey(mood, keyPress('Enter'))).toBe('kept')
        expect(played).toEqual([mood.point.save])
        expect(view.pressCardKey(mood, keyPress('Enter', { isOnCard: false }))).toBe('unused')
        const ending = nodes.find(node => node.type === 'end') as MapNode

        expect(view.pressCardKey(ending, keyPress('NumpadEnter'))).toBe('unused')
        const locked = { ...mood.point.save, stage: { ...mood.point.save.stage, locked: 'always' as const } }

        expect(view.canPlayFrom(locked)).toBe(false)
        expect(mapViewOver({ ignoresLocks: true }).view.canPlayFrom(locked)).toBe(true)
    })

    it('closes on Escape or the player\'s key for the map, once, unless a card took it', () => {
        const { view, asked } = mapViewOver()
        const press = { code: 'KeyM', isRepeat: false, isPlain: true, isTaken: false }

        expect(view.pressScreenKey(press)).toBe(true)
        expect(view.pressScreenKey({ ...press, isRepeat: true })).toBe(false)
        expect(view.pressScreenKey({ ...press, isPlain: false })).toBe(false)
        expect(view.pressScreenKey({ ...press, code: 'Escape', isTaken: true })).toBe(false)
        expect(view.pressScreenKey({ ...press, code: 'Escape', isPlain: false })).toBe(true)
        expect(view.pressScreenKey({ ...press, code: 'KeyN' })).toBe(false)
        expect(asked).toEqual(['close', 'close'])
    })
})
