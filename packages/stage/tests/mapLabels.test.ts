import { afterEach, describe, expect, it } from 'vitest'
import { computed, ref } from 'vue'
import { exploreStory, layOutProgressMap, type MapNode, type ProgressMap } from '@cyberdeck/core'
import type { Locale } from '../src/i18n/locale'
import { messagesIn } from '../src/i18n/messages'
import type { MapSide } from '../src/map/mapLayout'
import type { MapPointValue } from '../src/map/mapPoints'
import { useMapLabels } from '../src/map/useMapLabels'
import { inScope, stopScopes } from './effectScopes'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)

const STORY = storyFromText([
    '[choice: Door]', '> Open = Open', '> Leave = Leave',
    '[if: Door is Open]', 'Inside.', '[ending: Inside]', '[end]',
    'You leave.',
])
const EXPLORED = layOutProgressMap(exploreStory(STORY, () => 0).progress, STORY)
const text = messagesIn('en').map

type PointNode = Extract<MapNode, { type: 'point' }>

const doorOf = (map: ProgressMap) => map.nodes.find(node => node.type === 'point') as PointNode

/** The labels over a map given as it is, whose points can all be played from while `isPlayable`. */
function labelsOver(options: { map?: ProgressMap; isMac?: boolean; locale?: Locale } = {}) {
    const map = ref(options.map ?? EXPLORED)
    const values = ref(new Map<string, readonly MapPointValue[]>())
    const pageSides = ref<MapSide[]>([])
    const isEveryPath = ref(false)
    const isPlayable = ref(true)
    const labels = inScope(() => useMapLabels({
        view: {
            map: computed(() => map.value),
            values: computed(() => values.value),
            pageSides: computed(() => pageSides.value),
            canPlayFrom: () => isPlayable.value,
        },
        text: () => options.locale === undefined ? text : messagesIn(options.locale).map,
        locale: () => options.locale ?? 'en',
        endingsText: () => messagesIn('en').story,
        keyName: code => `<${code}>`,
        isEveryPath: () => isEveryPath.value,
        isMac: options.isMac ?? false,
    }))

    return { labels, map, values, pageSides, isEveryPath, isPlayable }
}

describe('the map\'s labels', () => {
    it('names the map, and the endings reached when the story has some', () => {
        const { labels, isEveryPath, map } = labelsOver()

        expect(labels.mapName.value).toBe(text.routesExplored)
        isEveryPath.value = true
        expect(labels.mapName.value).toBe(text.everyPath)
        expect(labels.endingsLine.value).toBe(messagesIn('en').story.endingsReached({ reached: EXPLORED.endingsReached, total: 1 }))
        map.value = { ...EXPLORED, endingsTotal: 0 }
        expect(labels.endingsLine.value).toBeNull()
    })

    it('names the keys as the keyboard prints them, ⌘ for Ctrl on a Mac', () => {
        expect(labelsOver().labels.keys.value).toEqual({
            escape: '<Escape>',
            arrows: ['<ArrowLeft>', '<ArrowRight>', '<ArrowUp>', '<ArrowDown>'],
            ends: ['<Home>', '<End>'],
            ctrl: 'Ctrl',
        })
        expect(labelsOver({ isMac: true }).labels.keys.value.ctrl).toBe('⌘')
    })

    it('offers a strip on each side with more map, telling the keys that turn the same page', () => {
        const { labels, pageSides } = labelsOver()

        expect(labels.strips.value).toEqual([])
        pageSides.value = ['right', 'down']
        expect(labels.strips.value).toEqual([
            { side: 'right', arrow: '›', label: text.pageRight, title: text.pageStrip({ page: text.pageRight, ctrl: 'Ctrl', key: '<ArrowRight>' }) },
            { side: 'down', arrow: '˅', label: text.pageDown, title: text.pageStrip({ page: text.pageDown, ctrl: 'Ctrl', key: '<ArrowDown>' }) },
        ])
    })

    it('tells a screen reader whether Enter plays from a point, and names an ending', () => {
        const { labels, isPlayable } = labelsOver()
        const door = doorOf(EXPLORED)
        const doorCard = () => labels.cards.value.find(card => card.node.key === door.key)

        expect(doorCard()).toMatchObject({
            label: text.pointCard({ chapter: text.untitledChapter, decision: 'Door', playKey: '<Enter>' }),
            chapter: text.untitledChapter,
            playFrom: door.point.save,
        })
        isPlayable.value = false
        expect(doorCard()).toMatchObject({ label: text.pointCardForwardOnly({ chapter: text.untitledChapter, decision: 'Door' }), playFrom: null })
        expect(labels.cards.value.find(card => card.type === 'end')).toMatchObject({ label: 'Inside', ending: text.namedEnding({ ending: 'Inside' }) })
    })

    it('marks options taken or not, and plays an option from the path that offers it', () => {
        const door = doorOf(EXPLORED)
        const elsewhere = { ...door.point.save }
        const offered: PointNode = {
            ...door,
            options: door.options.map((option, optionIndex) => ({ ...option, isTaken: optionIndex === 0, offeredIn: optionIndex === 1 ? elsewhere : null })),
        }
        const { labels } = labelsOver({ map: { ...EXPLORED, nodes: [offered] } })
        const card = labels.cards.value[0]

        expect(card?.type === 'point' && card.options.map(option => [option.mark, option.playFrom])).toEqual([['›', null], ['?', elsewhere]])
    })

    it('words the values a point held one line each, in the player\'s language, and none on a point that held none', () => {
        const door = doorOf(EXPLORED)
        const held: readonly MapPointValue[] = [{ name: 'Mood', items: ['Happy', 'Calm'] }, { name: 'Coins', items: ['3'] }]
        const english = labelsOver()
        const french = labelsOver({ locale: 'fr' })
        const valuesOf = (labels: typeof english.labels) => labels.cards.value.find(card => card.node.key === door.key)?.values

        expect(valuesOf(english.labels)).toBeUndefined()
        english.values.value = new Map([[door.key, held]])
        french.values.value = new Map([[door.key, held]])
        expect(valuesOf(english.labels)).toBe('Mood: Happy, Calm\nCoins: 3')
        expect(valuesOf(french.labels)).toBe('Mood\u00a0: Happy, Calm\nCoins\u00a0: 3')
    })
})
