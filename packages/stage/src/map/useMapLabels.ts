import type { MapNode, SaveData } from '@cyberdeck/core'
import { computed } from 'vue'
import { shortListText } from '../i18n/listText'
import type { Locale } from '../i18n/locale'
import type { Messages } from '../i18n/messages'
import type { MapSide } from './mapLayout'
import type { MapView } from './useMapView'

type MapText = Messages['map']
type MapPointNode = Extract<MapNode, { type: 'point' }>
type MapEndNode = Extract<MapNode, { type: 'end' }>

const STRIP_ARROWS: Readonly<Record<MapSide, string>> = { left: '‹', right: '›', up: '˄', down: '˅' }
const ARROW_KEYS: Readonly<Record<MapSide, string>> = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }
const SIDES: readonly MapSide[] = ['left', 'right', 'up', 'down']

export interface MapLabelsDependencies {
    view: Pick<MapView, 'map' | 'values' | 'pageSides' | 'canPlayFrom'>
    text: () => MapText
    /** The language of `text`, which lists a point's values its own way. */
    locale: () => Locale
    /** The endings reached, counted in the words of the end screen. */
    endingsText: () => Pick<Messages['story'], 'endingsReached'>
    /** The name of the key at a `KeyboardEvent.code`, in the player's language and as their keyboard prints it. */
    keyName: (code: string) => string
    isEveryPath: () => boolean
    /** A Mac's map takes ⌘ as well as Ctrl with an arrow: its hints name ⌘, the key its keyboard has. */
    isMac: boolean
}

/** The keys the map's header names. */
export interface MapKeys {
    escape: string
    /** Left, right, up and down. */
    arrows: readonly string[]
    /** Home and End. */
    ends: readonly string[]
    ctrl: string
}

/** A strip at an edge of the view beyond which there is more map: pressed, it turns a page. */
export interface MapStrip {
    side: MapSide
    arrow: string
    label: string
    title: string
}

/** An option on its point's card: played from (`playFrom`) where only another path offers it. */
export interface MapOptionShown {
    id: string
    text: string
    isTaken: boolean
    /** Beside an option that cannot be played from here: › taken, ? not tried yet. */
    mark: string
    playFrom: SaveData | null
}

/**
 * A card as shown, with its name for a screen reader (`label`) and the values its point held, one
 * line each (`values`, undefined when it held none, and on an ending).
 */
export type MapCard =
    | {
        type: 'point'
        node: MapPointNode
        label: string
        values: string | undefined
        chapter: string
        playFrom: SaveData | null
        options: readonly MapOptionShown[]
    }
    | { type: 'end'; node: MapEndNode; label: string; values: undefined; ending: string }

/** The map's words: its name, its keys, its strips, and what each card says and plays from. */
export function useMapLabels(dependencies: MapLabelsDependencies) {
    const { view, text, locale, keyName } = dependencies
    const playable = (save: SaveData | null) => save !== null && view.canPlayFrom(save) ? save : null

    const keys = computed<MapKeys>(() => ({
        escape: keyName('Escape'),
        arrows: SIDES.map(side => keyName(ARROW_KEYS[side])),
        ends: ['Home', 'End'].map(keyName),
        ctrl: dependencies.isMac ? '⌘' : 'Ctrl',
    }))

    const strips = computed<readonly MapStrip[]>(() => {
        const labels = { left: text().pageLeft, right: text().pageRight, up: text().pageUp, down: text().pageDown }

        return view.pageSides.value.map(side => ({
            side,
            arrow: STRIP_ARROWS[side],
            label: labels[side],
            title: text().pageStrip({ page: labels[side], ctrl: keys.value.ctrl, key: keyName(ARROW_KEYS[side]) }),
        }))
    })

    function valuesOf(node: MapPointNode): string | undefined {
        const values = view.values.value.get(node.key) ?? []

        return values.length === 0
            ? undefined
            : values.map(value => text().valueLine({ name: value.name, items: shortListText(value.items, locale()) })).join('\n')
    }

    function pointCard(node: MapPointNode): MapCard {
        const chapter = node.chapterTitle ?? text().untitledChapter
        const playFrom = playable(node.point.save)

        return {
            type: 'point',
            node,
            // Whether Enter plays from it, which the card's button tells only to the eye.
            label: playFrom === null
                ? text().pointCardForwardOnly({ chapter, decision: node.decisionName })
                : text().pointCard({ chapter, decision: node.decisionName, playKey: keyName('Enter') }),
            values: valuesOf(node),
            chapter,
            playFrom,
            options: node.options.map(option => ({
                id: option.optionId,
                text: option.text,
                isTaken: option.isTaken,
                mark: option.isTaken ? '›' : '?',
                playFrom: playable(option.offeredIn),
            })),
        }
    }

    const cards = computed<readonly MapCard[]>(() => view.map.value.nodes.map(node => node.type === 'point'
        ? pointCard(node)
        : {
            type: 'end',
            node,
            label: node.endingName ?? text().theEnd,
            values: undefined,
            ending: node.endingName === null ? text().theEnd : text().namedEnding({ ending: node.endingName }),
        }))

    return {
        /** Which map this is: of the paths played, or of every path for the author. */
        mapName: computed(() => dependencies.isEveryPath() ? text().everyPath : text().routesExplored),
        /** Null for a story without endings. */
        endingsLine: computed(() => {
            const { endingsReached, endingsTotal } = view.map.value

            return endingsTotal > 0 ? dependencies.endingsText().endingsReached({ reached: endingsReached, total: endingsTotal }) : null
        }),
        keys,
        strips,
        cards,
    }
}
