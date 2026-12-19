import type { StoryboardEntry } from '@cyberdeck/core'

/** A kind of marker the storyboard shows: a stored node that is neither a page, a choice nor a block. */
type MarkerType = Extract<StoryboardEntry, { type: 'marker' }>['node']['type']

/** The symbol of each kind of marker that has one, in the grid and the tree. */
export const MARKER_SYMBOLS: Readonly<Partial<Record<MarkerType, string>>> = {
    stage: '◧',
    set: '=',
    count: '±',
    ask: '✎',
    askNumber: '#',
    askCode: '⚿',
    walk: '⚑',
    draw: '⚄',
    copy: '=',
    list: '☰',
    take: '⇤',
    grid: '▦',
    unset: '∅',
    definition: '◇',
    ending: '★',
    remember: '✦',
    break: '⤴',
    play: '▷',
}
