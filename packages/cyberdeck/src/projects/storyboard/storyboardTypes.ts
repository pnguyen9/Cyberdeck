import type { LevelElement, StoryboardEntry } from '@cyberdeck/core'

/** An entry of the storyboard that can be focused and edited: a card or a marker. */
export type EditableEntry = Extract<StoryboardEntry, { type: 'card' | 'marker' }>

/** A loop or condition as the grid draws it, with its branches. */
export type BlockElement = Extract<LevelElement, { kind: 'block' }>

/** How the storyboard shows the chapter or scene. */
export type StoryboardView = 'grid' | 'tree' | 'graph' | 'text'

/** Where the page the panel's add button writes goes. */
export type AddPlace = 'firstPage' | 'emptySlot' | 'afterFocus'
