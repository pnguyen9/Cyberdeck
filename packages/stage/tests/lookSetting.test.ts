import { afterEach, describe, expect, it } from 'vitest'
import { computed, shallowRef } from 'vue'
import { messagesIn } from '../src/i18n/messages'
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
            look,
            custom,
            contrasts,
            preset: computed(() => presetOf(look.value)),
            pickPreset: (preset: LookPreset | 'custom') => {
                look.value = preset === 'custom' ? custom.value ?? look.value : PRESET_LOOKS[preset]
            },
        },
        messages: () => messagesIn(locale).look,
        locale: () => locale,
    }))

    return { look, custom, contrasts, setting }
}

describe('the setting of the application\'s look', () => {
    it('goes back to the default preset, which it marks, and which it cannot go back to again', () => {
        const { look, setting } = settingOver()

        expect(setting.presetLabel(DEFAULT_LOOK_PRESET)).toBe(`${messagesIn('en').look.presetNames[DEFAULT_LOOK_PRESET]} (default)`)
        expect(setting.presetLabel('paper')).toBe('Paper')
        expect(settingOver('fr').setting.presetLabel(DEFAULT_LOOK_PRESET)).toBe(`${messagesIn('fr').look.presetNames[DEFAULT_LOOK_PRESET]} (par défaut)`)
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
            lines: ['Contrast: text 14.4:1, titles 7.1:1. Borders 2:1.', messagesIn('en').look.lowContrast, messagesIn('en').look.lowBorders],
            isLow: true,
        })
    })

    it('names each corner of the gradient beside its colour, in the order of the look\'s corners', () => {
        const { look, setting } = settingOver('fr')

        look.value = { ...PRESET_LOOKS.paper, corners: ['#000001', '#000002', '#000003', '#000004'] }
        expect(setting.cornerFields.value).toEqual([
            { index: 0, colour: '#000001', label: 'En haut à gauche' },
            { index: 1, colour: '#000002', label: 'En haut à droite' },
            { index: 2, colour: '#000003', label: 'En bas à gauche' },
            { index: 3, colour: '#000004', label: 'En bas à droite' },
        ])
    })
})
