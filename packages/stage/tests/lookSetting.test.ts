import { afterEach, describe, expect, it } from 'vitest'
import { computed, shallowRef } from 'vue'
import { lookMessages } from '../src/i18n/lookMessages'
import { DEFAULT_LOOK_PRESET, lookVariables, PRESET_LOOKS, presetOf, type AppLook, type LookContrasts, type LookPreset } from '../src/look/appLook'
import { useLookSetting } from '../src/look/useLookSetting'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

const READABLE: LookContrasts = { text: 14.42, accent: 7.08, border: 2, isTextLow: false, isBorderLow: false }

/** The setting over a look held in memory, its contrasts given by the test. */
function settingOver(locale: 'en' | 'fr' = 'en') {
    const look = shallowRef<AppLook>(PRESET_LOOKS.paper)
    const custom = shallowRef<AppLook | null>(null)
    const contrasts = shallowRef<LookContrasts>(READABLE)
    const setting = inScope(() => useLookSetting({
        look: {
            custom,
            contrasts,
            preset: computed(() => presetOf(look.value)),
            pickPreset: (preset: LookPreset | 'custom') => {
                look.value = preset === 'custom' ? custom.value ?? look.value : PRESET_LOOKS[preset]
            },
        },
        messages: () => lookMessages[locale],
        locale: () => locale,
    }))

    return { look, custom, contrasts, setting }
}

describe('the setting of the application\'s look', () => {
    it('goes back to the default preset, which it marks, and which it cannot go back to again', () => {
        const { look, setting } = settingOver()

        expect(setting.presetLabel(DEFAULT_LOOK_PRESET)).toBe(`${lookMessages.en.presetNames[DEFAULT_LOOK_PRESET]} (default)`)
        expect(setting.presetLabel('paper')).toBe('Paper')
        expect(settingOver('fr').setting.presetLabel(DEFAULT_LOOK_PRESET)).toBe(`${lookMessages.fr.presetNames[DEFAULT_LOOK_PRESET]} (par défaut)`)
        expect(setting.isDefaultPreset.value).toBe(false)
        setting.resetToDefault()
        expect(look.value).toEqual(PRESET_LOOKS[DEFAULT_LOOK_PRESET])
        expect(setting.isDefaultPreset.value).toBe(true)
    })

    it('dresses each preset\'s button in it, and the look of one\'s own once there is one', () => {
        const { custom, setting } = settingOver()
        const own = { ...PRESET_LOOKS.forest, borderKind: 'dotted' } as const

        expect(setting.presetSwatches.ocean).toEqual(lookVariables(PRESET_LOOKS.ocean))
        expect(setting.customSwatch.value).toBeNull()
        custom.value = own
        expect(setting.customSwatch.value).toEqual(lookVariables(own))
    })

    it('tells the contrasts on one line, in the setting\'s language, the borders\' when there are borders', () => {
        const { contrasts, setting } = settingOver('fr')

        expect(setting.contrastLines.value).toEqual({ lines: ['Contraste\u00a0: texte 14,4:1, titres 7,1:1. Bordures 2:1.'], isLow: false })
        contrasts.value = { ...READABLE, border: null }
        expect(setting.contrastLines.value.lines).toEqual(['Contraste\u00a0: texte 14,4:1, titres 7,1:1.'])
    })

    it('warns of low contrasts on lines of their own', () => {
        const { contrasts, setting } = settingOver()

        contrasts.value = { ...READABLE, isTextLow: true, isBorderLow: true }
        expect(setting.contrastLines.value).toEqual({
            lines: ['Contrast: text 14.4:1, titles 7.1:1. Borders 2:1.', lookMessages.en.lowContrast, lookMessages.en.lowBorders],
            isLow: true,
        })
    })
})
