import { computed, type ComputedRef } from 'vue'
import type { Messages } from '../i18n/messages'
import { DEFAULT_LOOK_PRESET, LOOK_PRESETS, lookVariables, PRESET_LOOKS, type LookPreset } from './appLook'
import type { AppLookState } from './appLookState'

/** The messages that word the presets' names and the look's contrasts. */
export type LookSettingMessages = Pick<
    Messages['look'],
    'presetNames' | 'defaultPreset' | 'contrast' | 'contrastWithBorders' | 'lowContrast' | 'lowBorders' | 'corners'
>

export interface LookSettingDependencies {
    look: Pick<AppLookState, 'look' | 'custom' | 'preset' | 'contrasts' | 'pickPreset'>
    messages: () => LookSettingMessages
    locale: () => string
}

/** The look's contrasts as the setting tells them, line by line, and whether one is too low. */
export interface ContrastLines {
    lines: string[]
    isLow: boolean
}

/** One corner of the gradient as its colour field shows it. */
export interface CornerField {
    /** The corner's place in the look's corners, which its colour is changed at. */
    index: CornerIndex
    colour: string
    label: string
}

const CORNER_INDEXES = [0, 1, 2, 3] as const

type CornerIndex = (typeof CORNER_INDEXES)[number]

export interface LookSetting {
    /** Each preset's button wears it, as the page behind the screens would. */
    presetSwatches: Readonly<Record<LookPreset, Record<string, string>>>
    /** The look of one's own as its button wears it. Null before there is one. */
    customSwatch: ComputedRef<Record<string, string> | null>
    /** A preset's name on its button, the default one marked as such. */
    presetLabel: (preset: LookPreset) => string
    /** The look is the default one already: nothing to go back to. */
    isDefaultPreset: ComputedRef<boolean>
    resetToDefault: () => void
    contrastLines: ComputedRef<ContrastLines>
    /** The gradient's corners, each with its colour and its name, in the order of the look's corners. */
    cornerFields: ComputedRef<CornerField[]>
}

const PRESET_SWATCHES = Object.fromEntries(LOOK_PRESETS.map(name => [name, lookVariables(PRESET_LOOKS[name])])) as
    Record<LookPreset, Record<string, string>>

/** The setting of the application's own look: the presets as they look, going back to the default, and the contrasts told. */
export function useLookSetting(dependencies: LookSettingDependencies): LookSetting {
    const { look, messages } = dependencies
    const number = computed(() => new Intl.NumberFormat(dependencies.locale(), { maximumFractionDigits: 1 }))

    return {
        presetSwatches: PRESET_SWATCHES,
        customSwatch: computed(() => look.custom.value === null ? null : lookVariables(look.custom.value)),
        presetLabel: preset => {
            const name = messages().presetNames[preset]

            return preset === DEFAULT_LOOK_PRESET ? messages().defaultPreset({ name }) : name
        },
        isDefaultPreset: computed(() => look.preset.value === DEFAULT_LOOK_PRESET),
        resetToDefault: () => { look.pickPreset(DEFAULT_LOOK_PRESET) },
        contrastLines: computed(() => {
            const contrasts = look.contrasts.value
            const format = (contrast: number) => number.value.format(contrast)
            const ratios = { text: format(contrasts.text), accent: format(contrasts.accent) }

            return {
                lines: [
                    contrasts.border === null
                        ? messages().contrast(ratios)
                        : messages().contrastWithBorders({ ...ratios, border: format(contrasts.border) }),
                    ...contrasts.isTextLow ? [messages().lowContrast] : [],
                    ...contrasts.isBorderLow ? [messages().lowBorders] : [],
                ],
                isLow: contrasts.isTextLow || contrasts.isBorderLow,
            }
        }),
        cornerFields: computed(() => CORNER_INDEXES.map(index => ({
            index,
            colour: look.look.value.corners[index],
            label: messages().corners[index],
        }))),
    }
}
