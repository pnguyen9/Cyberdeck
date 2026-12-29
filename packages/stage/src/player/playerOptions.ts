import type { Ref } from 'vue'
import type { PlayableStory, SaveData } from '@cyberdeck/core'
import type { SaveStore } from '../shared/saveStore'
import type { PlayerSettings } from '../settings/playerSettings'
import type { Box } from '../input/arrowNavigation'
import type { StageAnimation, StageEffectTarget } from './stageEffects'
import type { BackOutButton } from './useCardTargets'

/** What the application asks of a player, as `PlayerView`'s properties say it: a flag left out is false. */
/** Whose settings a game follows: its own, or the profile's shared by every game. */
export type SettingsOwner = 'game' | 'profile'

export interface PlayerProps {
    readonly story: PlayableStory
    readonly saveStore: SaveStore
    readonly resumeFrom: SaveData | null
    readonly resumesFromMap: boolean
    readonly canOpenMap: boolean
    readonly canInspect: boolean
    readonly ignoresLocks: boolean
    readonly skipsUnread: boolean
    readonly settingsOf?: SettingsOwner | undefined
    readonly defaultLanguage?: string | undefined
}

/** What a player tells the application around it. */
export interface PlayerOutputs {
    leave: () => void
    map: () => void
    /** The end screen asks for the game again from its start, in the language picked for it. */
    newGame: (language: string) => void
    /** The game is to keep settings of its own, or to follow the profile's. */
    ownSettings: (isOwn: boolean) => void
}

/** The player's component telling the application, by the events it declares. */
type PlayerEmit =
    & ((event: 'leave') => void)
    & ((event: 'map') => void)
    & ((event: 'newGame', language: string) => void)
    & ((event: 'ownSettings', isOwn: boolean) => void)

/** What a player tells the application, told as its component's events. */
export function outputsTelling(emit: PlayerEmit): PlayerOutputs {
    return {
        leave: () => emit('leave'),
        map: () => emit('map'),
        newGame: language => emit('newGame', language),
        ownSettings: isOwn => emit('ownSettings', isOwn),
    }
}

/** A row of cards as the presenter reaches it: an effect played on a card, by its `cardKey`, the row measured, and a card focused. */
export interface CardRowPart {
    animate: (key: string, animation: StageAnimation) => void
    element: () => HTMLElement | undefined
    /** Gives the keyboard focus to a card a choice is picked on, by its key, when the row has it. */
    focusCard: (key: string) => void
    /** Where a card a choice is picked on stands, by its key: null when the row has none drawn. */
    cardBox: (key: string) => Box | null
}

/** The parts of the player's screen its presenter reaches, once drawn: what they measure, play or focus. */
export interface PlayerScreenParts {
    /** The element the stage is scaled to fill. */
    viewport: Readonly<Ref<HTMLElement | null>>
    textBox: () => HTMLElement | undefined
    /** The message box under a walk's or a street's framed view, which stands where the text box does. */
    messageBox: () => HTMLElement | undefined
    quickMenu: () => HTMLElement | undefined
    /** The options of a choice, whose height the menu stands above when they are drawn below. */
    choiceMenu: () => HTMLElement | undefined
    /** The button leaving the game, over the viewport's top left corner, which the framed view's left column stays under. */
    leaveButton: () => HTMLElement | undefined
    stageLayers: () => { animate: (target: StageEffectTarget, animation: StageAnimation) => void } | null
    /** The party's cards, whose member an effect aimed at its character moves too, and whose row the layout makes room for. */
    partyRow: () => CardRowPart | null
    /** The party's columns beside a framed view, left then right, whose height the layout fits: undefined while they are not drawn. */
    partyColumns: () => readonly (HTMLElement | undefined)[]
    /** The foes' cards, likewise, an effect aimed at a lettered foe moving its card alone. */
    foesRow: () => CardRowPart | null
    endScreen: () => { focusQuestion: () => void; focusAsker: () => void } | null
    /** The button backing out of a choice picked on cards, which the arrows reach from the cards: null for none. */
    choiceBackOut: () => BackOutButton | null
}

export interface PlayerOptions {
    props: PlayerProps
    /** The player's choices, which the application keeps. */
    settings: Ref<PlayerSettings>
    outputs: PlayerOutputs
    parts: PlayerScreenParts
}
