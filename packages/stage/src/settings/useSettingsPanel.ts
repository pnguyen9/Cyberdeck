import { computed, type Ref } from 'vue'
import type { settingsMessages } from '../i18n/settingsMessages'
import { DEFAULT_CHOICES, drawnTextScale, INTERFACE_SCALES, TEXT_SCALES, type PlayerSettings } from './playerSettings'

type SettingsText = (typeof settingsMessages)['en']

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
] as const

const VOLUMES = ['musicVolume', 'soundVolume', 'voiceVolume'] as const

export type Volume = (typeof VOLUMES)[number]

export interface SettingsPanelDependencies {
    /** The player's settings, which every change replaces. */
    settings: Ref<PlayerSettings>
    text: () => SettingsText
}

/** The defaults of `names`, as a change to the settings. */
function defaultsOf(names: readonly (keyof typeof DEFAULT_CHOICES)[]): Partial<PlayerSettings> {
    return Object.fromEntries(names.map(name => [name, DEFAULT_CHOICES[name]]))
}

/**
 * The settings panel's state and commands, but for the inputs of each action (`useRebinding`): the
 * percents shown, the changes made and each category's reset.
 */
export function useSettingsPanel({ settings, text }: SettingsPanelDependencies) {
    function update(change: Partial<PlayerSettings>) {
        settings.value = { ...settings.value, ...change }
    }

    const isInstant = computed(() => settings.value.textSpeed === 0)

    /** Text shown all at once, or at the default speed when turned off. */
    function setInstant(isOn: boolean) {
        update({ textSpeed: isOn ? 0 : DEFAULT_CHOICES.textSpeed })
    }

    /** Each volume as a whole percent, the slider's value, and as the player's language writes it. */
    const volumes = computed(() =>
        Object.fromEntries(VOLUMES.map(volume => {
            const percent = Math.round(settings.value[volume] * 100)

            return [volume, { percent, label: text().percent(percent) }]
        })) as Record<Volume, { percent: number; label: string }>)

    function setVolume(volume: Volume, percent: number) {
        update({ [volume]: percent / 100 })
    }

    const scaleChoices = <Scale extends number>(scales: readonly Scale[]) =>
        scales.map(scale => ({ scale, label: text().percent(scale * 100) }))
    const interfaceScales = computed(() => scaleChoices(INTERFACE_SCALES))
    const textScales = computed(() => scaleChoices(TEXT_SCALES))

    /** The size the text is drawn at, the larger of the interface's and its own, as the text size's hint says it. */
    const textSizeHelp = computed(() => text().textSizeHelp(text().percent(Math.round(drawnTextScale(settings.value) * 100))))

    return {
        update,
        isInstant,
        setInstant,
        volumes,
        setVolume,
        interfaceScales,
        textScales,
        textSizeHelp,
        resetSpeedAndVolumes: () => { update(defaultsOf(GENERAL_SETTINGS)) },
        resetAccessibility: () => { update(defaultsOf(ACCESSIBILITY_SETTINGS)) },
    }
}
