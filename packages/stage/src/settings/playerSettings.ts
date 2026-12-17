import { isRecord } from '@cyberdeck/core'
import {
    actionOf,
    DEFAULT_BINDINGS,
    defaultBindings,
    isSameInput,
    PLAYER_ACTIONS,
    type Bindings,
    type InputBinding,
    type PlayerAction,
} from '../input/bindings'
import type { KeyboardLayout } from '../input/keyboardLayout'
import { readStoredJson, readStoredText, writeStoredJson } from '../storedValues'

/** What a player chooses about how every game plays. */
export interface PlayerSettings {
    /** Characters shown per second. 0 shows each page whole at once. */
    textSpeed: number
    /** From 0 to 1. */
    musicVolume: number
    soundVolume: number
    /** Lines spoken, `[voice]`. */
    voiceVolume: number
    /** How fast auto mode reckons the player reads, in characters per second. */
    autoSpeed: number
    /**
     * How much larger the whole interface is drawn, its text included: the text box, the buttons, the
     * choices and the panels. The pictures of the stage keep their size.
     */
    interfaceScale: InterfaceScale
    /**
     * How much larger the text is drawn, on top of the interface's size. The text box grows to hold
     * it.
     */
    textScale: TextScale
    /** The text in a plain, open font, whatever the game's styles name. */
    readableFont: boolean
    /** The text box opaque, its border brighter. */
    strongContrast: boolean
    /** Pages and options read aloud by the voice of the browser or the system. */
    readAloud: boolean
    /** Timed choices wait for the player, however long they take. */
    untimedChoices: boolean
    /** The captions of videos that have them, over the picture. */
    captions: boolean
    /** How the name plate goes to the character speaking: sliding, jumping there, or staying put. */
    namePlateMotion: NamePlateMotion
    /** Where the name plate stays when it stays put. */
    namePlatePlace: NamePlatePlace
    /**
     * Less motion, as the system asks or chosen here: animated pictures show where they end or start,
     * pictures change without turning, the name plate jumps, the stage does not shake, a flash is a
     * soft glow.
     */
    motion: MotionChoice
    /** Each button of the menu shows its action's first key beside its name, and buttons that close or go back show Escape. */
    showKeys: boolean
    /**
     * How the menu's buttons show: always, folded and unfolded by the player with the menu's button
     * ☰ (`menuFolded`), or folded until ☰ unfolds them for one use.
     */
    menuButtons: MenuButtons
    /** The menu's buttons folded by the player, when they fold by hand: kept as they were left. */
    menuFolded: boolean
    /**
     * The keys are on the player's keyboard. Settings written before keys followed the keyboard lack
     * it: their actions on the US defaults are moved to the keys printing the same letters.
     */
    keysOnLayout: true
    /**
     * The name plate stays put unless the player chose otherwise. Settings written before it lack it:
     * the plate slid by default then, and every field was written, so their `slide` is read as that
     * default and the plate stays put; a plate chosen to jump or stay put keeps that choice.
     */
    namePlateStaysByDefault: true
    bindings: Bindings
}

export const NAME_PLATE_MOTIONS = ['slide', 'jump', 'fixed'] as const
export type NamePlateMotion = (typeof NAME_PLATE_MOTIONS)[number]
export const NAME_PLATE_PLACES = ['left', 'middle', 'right'] as const
export type NamePlatePlace = (typeof NAME_PLATE_PLACES)[number]

export const MENU_BUTTONS = ['always', 'byHand', 'whenNeeded'] as const
export type MenuButtons = (typeof MENU_BUTTONS)[number]

export const MOTION_CHOICES = ['system', 'less', 'full'] as const
export type MotionChoice = (typeof MOTION_CHOICES)[number]

export const TEXT_SPEED_RANGE = { slowest: 10, fastest: 150 } as const

export const AUTO_SPEED_RANGE = { slowest: 6, fastest: 40 } as const

export const INTERFACE_SCALES = [1, 1.25, 1.5] as const
export type InterfaceScale = (typeof INTERFACE_SCALES)[number]

export const TEXT_SCALES = [1, 1.25, 1.5] as const
export type TextScale = (typeof TEXT_SCALES)[number]

/** How much larger than a game's own size the text is drawn: the text size, or the interface's when it is larger. */
export function drawnTextScale(settings: Pick<PlayerSettings, 'interfaceScale' | 'textScale'>): number {
    return Math.max(settings.interfaceScale, settings.textScale)
}

/** The default settings, with the default keys of the player's keyboard (`readKeyboardLayout`). */
export function defaultPlayerSettings(layout: KeyboardLayout | null): PlayerSettings {
    return { ...DEFAULT_CHOICES, bindings: defaultBindings(layout) }
}

/** The default settings but the keys, which depend on the player's keyboard. */
export const DEFAULT_CHOICES: Readonly<Omit<PlayerSettings, 'bindings'>> = {
    textSpeed: 45,
    musicVolume: 0.6,
    soundVolume: 0.8,
    voiceVolume: 1,
    autoSpeed: 18,
    interfaceScale: 1,
    textScale: 1,
    readableFont: false,
    strongContrast: false,
    readAloud: false,
    untimedChoices: false,
    captions: false,
    namePlateMotion: 'fixed',
    namePlatePlace: 'left',
    motion: 'system',
    showKeys: false,
    menuButtons: 'byHand',
    menuFolded: false,
    keysOnLayout: true,
    namePlateStaysByDefault: true,
}

/**
 * Settings read back from storage: what is missing or damaged takes its default, and an action
 * newer than the settings gets its default inputs, but for those another action holds. In settings
 * from before `keysOnLayout`, an action on the US keyboard's defaults gets those of the player's (`layout`).
 */
export function parsePlayerSettings(value: unknown, layout: KeyboardLayout | null): PlayerSettings {
    const fields = isRecord(value) ? value : {}
    const defaults = defaultPlayerSettings(layout)

    return {
        textSpeed: fields.textSpeed === 0
      || (isNumber(fields.textSpeed) && fields.textSpeed >= TEXT_SPEED_RANGE.slowest && fields.textSpeed <= TEXT_SPEED_RANGE.fastest)
            ? fields.textSpeed
            : defaults.textSpeed,
        musicVolume: isVolume(fields.musicVolume) ? fields.musicVolume : defaults.musicVolume,
        soundVolume: isVolume(fields.soundVolume) ? fields.soundVolume : defaults.soundVolume,
        voiceVolume: isVolume(fields.voiceVolume) ? fields.voiceVolume : defaults.voiceVolume,
        autoSpeed: isNumber(fields.autoSpeed) && fields.autoSpeed >= AUTO_SPEED_RANGE.slowest && fields.autoSpeed <= AUTO_SPEED_RANGE.fastest
            ? fields.autoSpeed
            : defaults.autoSpeed,
        interfaceScale: (INTERFACE_SCALES as readonly unknown[]).includes(fields.interfaceScale)
            ? (fields.interfaceScale as InterfaceScale)
            : defaults.interfaceScale,
        textScale: (TEXT_SCALES as readonly unknown[]).includes(fields.textScale) ? (fields.textScale as TextScale) : defaults.textScale,
        readableFont: fields.readableFont === true,
        strongContrast: fields.strongContrast === true,
        readAloud: fields.readAloud === true,
        untimedChoices: fields.untimedChoices === true,
        captions: fields.captions === true,
        namePlateMotion: namePlateMotionOf(fields, defaults.namePlateMotion),
        namePlatePlace: (NAME_PLATE_PLACES as readonly unknown[]).includes(fields.namePlatePlace)
            ? (fields.namePlatePlace as NamePlatePlace)
            : defaults.namePlatePlace,
        motion: (MOTION_CHOICES as readonly unknown[]).includes(fields.motion) ? (fields.motion as MotionChoice) : defaults.motion,
        showKeys: fields.showKeys === true,
        menuButtons: (MENU_BUTTONS as readonly unknown[]).includes(fields.menuButtons)
            ? (fields.menuButtons as MenuButtons)
            : defaults.menuButtons,
        menuFolded: fields.menuFolded === true,
        keysOnLayout: true,
        namePlateStaysByDefault: true,
        bindings: parseBindings(isRecord(fields.bindings) ? fields.bindings : {}, fields.keysOnLayout !== true, defaults.bindings),
    }
}

/** The plate's motion as chosen, the default for one never chosen: a `slide` written while it was the default included. */
function namePlateMotionOf(fields: Record<string, unknown>, fallback: NamePlateMotion): NamePlateMotion {
    const stored = fields.namePlateMotion
    const isKnown = (NAME_PLATE_MOTIONS as readonly unknown[]).includes(stored)
    const isFormerDefault = stored === 'slide' && fields.namePlateStaysByDefault !== true

    return isKnown && !isFormerDefault ? (stored as NamePlateMotion) : fallback
}

function parseBindings(saved: Record<string, unknown>, isOnUsKeys: boolean, defaults: Bindings): Bindings {
    const chosen = new Map<PlayerAction, InputBinding[]>()

    for (const action of PLAYER_ACTIONS) {
        const inputs = Array.isArray(saved[action]) ? saved[action].filter(isInputBinding) : null

        if (inputs !== null && !(isOnUsKeys && isSameInput(inputs, DEFAULT_BINDINGS[action]))) {
            chosen.set(action, inputs)
        }
    }
    const chosenEntries = PLAYER_ACTIONS.map(action => [action, chosen.get(action) ?? []])
    const chosenBindings = Object.fromEntries(chosenEntries) as Record<PlayerAction, InputBinding[]>

    return Object.fromEntries(PLAYER_ACTIONS.map(action => [
        action,
        chosen.get(action) ?? defaults[action].filter(input => actionOf(chosenBindings, input, action) === null),
    ])) as Record<PlayerAction, InputBinding[]>
}

/**
 * Settings kept in a `Storage` (`localStorage`) under one key. Unreadable or unwritable storage keeps
 * the defaults. The default inputs suit the player's keyboard, as `layout` tells it when read.
 */
export function createStorageSettingsStore(storage: () => Storage, key: string, layout: () => KeyboardLayout | null) {
    return {
        read(): PlayerSettings {
            return parsePlayerSettings(readStoredJson(storage, key), layout())
        },
        write(settings: PlayerSettings): boolean {
            return writeStoredJson(storage, key, settings)
        },
        /** Whether settings were written here: a game without its own uses the profile's. */
        has(): boolean {
            return readStoredText(storage, key) !== null
        },
        remove() {
            try {
                storage().removeItem(key)
            } catch {
                // Storage refused: nothing was kept there to remove.
            }
        },
    }
}

function isNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value)
}

function isVolume(value: unknown): value is number {
    return isNumber(value) && value >= 0 && value <= 1
}

function isInputBinding(value: unknown): value is InputBinding {
    if (!isRecord(value)) {
        return false
    }

    switch (value.type) {
        case 'key':
            return typeof value.code === 'string' && value.code !== ''
        case 'mouseButton':
            return Number.isInteger(value.button) && (value.button as number) >= 0 && (value.button as number) <= 4
        case 'wheel':
            return value.direction === 'up' || value.direction === 'down'
        default:
            return false
    }
}
