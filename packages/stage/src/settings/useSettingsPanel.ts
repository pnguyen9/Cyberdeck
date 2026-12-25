import { computed, provide, readonly, ref, type InjectionKey, type Ref } from 'vue'
import { scrollingKeyUse } from '../app/useDialogFocus'
import { injectProvided } from '../shared/provided'
import { PLAYER_ACTIONS, type InputBinding, type PlayerAction } from '../input/bindings'
import type { KeyboardLayout } from '../input/keyboardLayout'
import type { Messages } from '../i18n/messages'
import type { PlayerPagePort } from '../input/playerPage'
import {
    DEFAULT_CHOICES,
    drawnTextScale,
    INTERFACE_SCALES,
    MENU_BUTTONS,
    MOTION_CHOICES,
    NAME_PLATE_MOTIONS,
    NAME_PLATE_PLACES,
    TEXT_SCALES,
    TEXT_SPEED_RANGE,
    type PlayerSettings,
} from './playerSettings'
import { useRebinding } from './useRebinding'

type SettingsText = Messages['settings']

/** The settings the general category's reset puts back: speeds and volumes, not full screen or language. */
const GENERAL_SETTINGS = ['textSpeed', 'musicVolume', 'soundVolume', 'voiceVolume', 'autoSpeed'] as const

/** The settings the accessibility category's reset puts back. */
const ACCESSIBILITY_SETTINGS = [
    'interfaceScale',
    'textScale',
    'readableFont',
    'strongContrast',
    'readAloud',
    'untimedChoices',
    'captions',
    'namePlateMotion',
    'namePlatePlace',
    'motion',
    'showKeys',
    'rememberOption',
] as const

const VOLUMES = ['musicVolume', 'soundVolume', 'voiceVolume'] as const

export type Volume = (typeof VOLUMES)[number]

/** The panel's categories, one shown at a time: text speed, volumes, the menu's buttons, full screen and language; accessibility; inputs. */
export const SETTINGS_CATEGORIES = ['general', 'accessibility', 'controls'] as const

export type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number]

/** One of a setting's choices, as its button names it. */
export interface SettingChoice<Value> {
    value: Value
    label: string
}

/** An action's line among the controls: its inputs, each with the label of the button taking it away. */
export interface KeyRow {
    action: PlayerAction
    label: string
    /** Waiting for the next input pressed, to give it to the action. */
    isListening: boolean
    /** The add button's words: asking for an input while listening, offering to add one otherwise. */
    addLabel: string
    inputs: readonly { id: string; input: InputBinding; name: string; removeLabel: string }[]
}

export interface SettingsPanelDependencies {
    /** The player's settings, which every change replaces. */
    settings: Ref<PlayerSettings>
    text: () => SettingsText
    /** The player's keyboard layout, null where the browser does not tell it. */
    layout: () => KeyboardLayout | null
    /** An input's name, as the player's keyboard prints it. */
    describeInput: (input: InputBinding) => string
    page: Pick<PlayerPagePort, 'takeNextInput'>
    /** Whether the device can read the story aloud. */
    canReadAloud: boolean
}

/** The defaults of `names`, as a change to the settings. */
function defaultsOf(names: readonly (keyof typeof DEFAULT_CHOICES)[]): Partial<PlayerSettings> {
    return Object.fromEntries(names.map(name => [name, DEFAULT_CHOICES[name]]))
}

/**
 * The settings panel's state and commands: the category shown, the values and choices as they are
 * written, the changes made, each category's reset, and the inputs of each action (`useRebinding`).
 */
export function useSettingsPanel(dependencies: SettingsPanelDependencies) {
    const { settings, text, describeInput } = dependencies

    function update(change: Partial<PlayerSettings>) {
        settings.value = { ...settings.value, ...change }
    }

    const category = ref<SettingsCategory>('general')
    const rebinding = useRebinding({
        bindings: () => settings.value.bindings,
        setBindings: bindings => { update({ bindings }) },
        layout: dependencies.layout,
        text,
        describeInput,
        page: dependencies.page,
    })

    const isInstant = computed(() => settings.value.textSpeed === 0)

    /** Text shown all at once, or at the default speed when turned off. */
    function setInstant(isOn: boolean) {
        update({ textSpeed: isOn ? 0 : DEFAULT_CHOICES.textSpeed })
    }

    /** Text shown at once puts the slider at its fastest. */
    const textSpeed = computed(() => isInstant.value
        ? { value: TEXT_SPEED_RANGE.fastest, label: text().instant }
        : { value: settings.value.textSpeed, label: text().speed({ charactersPerSecond: settings.value.textSpeed }) })

    /** Each volume as a whole percent, the slider's value, and as the player's language writes it. */
    const volumes = computed(() =>
        Object.fromEntries(VOLUMES.map(volume => {
            const percent = Math.round(settings.value[volume] * 100)

            return [volume, { percent, label: text().percent({ value: percent }) }]
        })) as Record<Volume, { percent: number; label: string }>)

    function setVolume(volume: Volume, percent: number) {
        update({ [volume]: percent / 100 })
    }

    const named = <Value extends string>(values: readonly Value[], names: Readonly<Record<Value, string>>) =>
        values.map(value => ({ value, label: names[value] }))
    const asPercents = <Scale extends number>(scales: readonly Scale[]) =>
        scales.map(scale => ({ value: scale, label: text().percent({ value: scale * 100 }) }))

    /** The choices of each setting offered as buttons. */
    const choices = computed(() => ({
        menuButtons: named(MENU_BUTTONS, text().menuButtonsChoices),
        interfaceScale: asPercents(INTERFACE_SCALES),
        textScale: asPercents(TEXT_SCALES),
        namePlateMotion: named(NAME_PLATE_MOTIONS, text().namePlateMotions),
        namePlatePlace: named(NAME_PLATE_PLACES, text().namePlatePlaces),
        motion: named(MOTION_CHOICES, text().motions),
    }))

    const keyRows = computed<readonly KeyRow[]>(() => PLAYER_ACTIONS.map(action => ({
        action,
        label: rebinding.actionLabel(action),
        isListening: rebinding.listeningFor.value === action,
        addLabel: rebinding.listeningFor.value === action ? text().pressInput : text().addKey,
        inputs: settings.value.bindings[action].map(input => ({
            id: JSON.stringify(input),
            input,
            name: describeInput(input),
            removeLabel: text().removeInput({ input: describeInput(input) }),
        })),
    })))

    /** Where the browser does not tell the layout, keys are named as on a US keyboard. */
    const isLayoutUnknown = computed(() => dependencies.layout() === null)

    return {
        settings: readonly(settings),
        update,
        category: readonly(category),
        chooseCategory: (shown: SettingsCategory) => { category.value = shown },
        /** The shown category's name, for a screen reader entering it. */
        categoryLabel: computed(() => category.value === 'controls' ? text().keys : text().categories[category.value]),
        isInstant,
        setInstant,
        textSpeed,
        autoSpeedLabel: computed(() => `${text().speed({ charactersPerSecond: settings.value.autoSpeed })} · ${text().autoSpeedHelp}`),
        volumes,
        setVolume,
        choices,
        /** The size the text is drawn at, the larger of the interface's and its own, as the text size's hint says it. */
        textSizeHelp: computed(() => text().textSizeHelp({ size: text().percent({ value: Math.round(drawnTextScale(settings.value) * 100) }) })),
        canReadAloud: dependencies.canReadAloud,
        readAloudHelp: computed(() => dependencies.canReadAloud ? text().readAloudHelp : text().readAloudUnavailable),
        /** Under the setting showing keys, whether to tell that they are named as on a US keyboard. */
        showsKeyPositionsHint: computed(() => settings.value.showKeys && isLayoutUnknown.value),
        /** What the last change of an input did; on the controls, by default, how keys are named. */
        notice: computed(() => rebinding.notice.value ?? (category.value === 'controls' && isLayoutUnknown.value ? text().keyPositions : '')),
        keyRows,
        listen: rebinding.listen,
        remove: rebinding.remove,
        resetKeys: rebinding.resetKeys,
        /** The full screen button's words, offering to leave the full screen while the window fills it. */
        fullscreenLabel: (isFullscreen: boolean) => isFullscreen ? text().leaveFullscreen : text().fullscreen,
        resetSpeedAndVolumes: () => { update(defaultsOf(GENERAL_SETTINGS)) },
        resetAccessibility: () => { update(defaultsOf(ACCESSIBILITY_SETTINGS)) },
        /** The keys scrolling a category stay the panel's: none of them reaches the story behind. */
        pressKey: scrollingKeyUse,
    }
}

export type SettingsPanel = ReturnType<typeof useSettingsPanel>

const SETTINGS_PANEL: InjectionKey<SettingsPanel> = Symbol('settings panel')

/** Hands the panel's presenter to the parts drawing its categories. */
export function provideSettingsPanel(panel: SettingsPanel): SettingsPanel {
    provide(SETTINGS_PANEL, panel)
    return panel
}

/** The presenter of the settings panel a part is drawn in. */
export function useProvidedSettingsPanel(): SettingsPanel {
    return injectProvided(SETTINGS_PANEL, 'settings panel', 'a part of the settings panel is drawn outside the panel')
}
