import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { settingsMessages } from '../src/i18n/settingsMessages'
import { DEFAULT_BINDINGS } from '../src/input/bindings'
import { DEFAULT_CHOICES, type PlayerSettings } from '../src/settings/playerSettings'
import { useSettingsPanel } from '../src/settings/useSettingsPanel'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

/** Settings changed from every default the panel resets, keys included. */
const CHANGED: PlayerSettings = {
    ...DEFAULT_CHOICES,
    textSpeed: 90,
    musicVolume: 0.333,
    soundVolume: 0.2,
    voiceVolume: 0.5,
    autoSpeed: 30,
    interfaceScale: 1.5,
    textScale: 1.25,
    readableFont: true,
    strongContrast: true,
    readAloud: true,
    untimedChoices: true,
    captions: true,
    namePlateMotion: 'fixed',
    namePlatePlace: 'right',
    motion: 'less',
    showKeys: true,
    menuButtons: 'always',
    bindings: { ...DEFAULT_BINDINGS, log: [] },
}

function panelOver(settings: PlayerSettings, locale: 'en' | 'fr' = 'en') {
    const shown = ref(settings)
    const panel = inScope(() => useSettingsPanel({ settings: shown, text: () => settingsMessages[locale] }))

    return { shown, panel }
}

describe('the settings panel', () => {
    it('shows each volume as a whole percent, in the player\'s language', () => {
        const { panel } = panelOver(CHANGED, 'fr')

        expect(panel.volumes.value.musicVolume).toEqual({ percent: 33, label: '33\u00a0%' })
        expect(panel.volumes.value.soundVolume.percent).toBe(20)
        expect(panel.volumes.value.voiceVolume.percent).toBe(50)
    })

    it('sets a volume from its percent', () => {
        const { shown, panel } = panelOver(CHANGED)

        panel.setVolume('soundVolume', 75)
        expect(shown.value.soundVolume).toBe(0.75)
        expect(panel.volumes.value.soundVolume.label).toBe('75%')
    })

    it('offers the interface and text sizes as percents, and tells the size the text is drawn at', () => {
        const { panel } = panelOver(CHANGED)

        expect(panel.interfaceScales.value.map(choice => choice.label)).toEqual(['100%', '125%', '150%'])
        expect(panel.textScales.value.map(choice => choice.scale)).toEqual([1, 1.25, 1.5])
        expect(panel.textSizeHelp.value).toBe(settingsMessages.en.textSizeHelp('150%'))
    })

    it('shows the text at once, and back at the default speed when turned off', () => {
        const { shown, panel } = panelOver(CHANGED)

        panel.setInstant(true)
        expect(panel.isInstant.value).toBe(true)
        panel.setInstant(false)
        expect(shown.value.textSpeed).toBe(DEFAULT_CHOICES.textSpeed)
        expect(panel.isInstant.value).toBe(false)
    })

    it('resets the speeds and volumes only', () => {
        const { shown, panel } = panelOver(CHANGED)

        panel.resetSpeedAndVolumes()
        expect(shown.value).toEqual({
            ...CHANGED,
            textSpeed: DEFAULT_CHOICES.textSpeed,
            musicVolume: DEFAULT_CHOICES.musicVolume,
            soundVolume: DEFAULT_CHOICES.soundVolume,
            voiceVolume: DEFAULT_CHOICES.voiceVolume,
            autoSpeed: DEFAULT_CHOICES.autoSpeed,
        })
    })

    it('resets the accessibility settings only, leaving the menu\'s buttons and the keys', () => {
        const { shown, panel } = panelOver(CHANGED)

        panel.resetAccessibility()
        expect(shown.value).toEqual({
            ...DEFAULT_CHOICES,
            textSpeed: CHANGED.textSpeed,
            musicVolume: CHANGED.musicVolume,
            soundVolume: CHANGED.soundVolume,
            voiceVolume: CHANGED.voiceVolume,
            autoSpeed: CHANGED.autoSpeed,
            menuButtons: CHANGED.menuButtons,
            bindings: CHANGED.bindings,
        })
    })
})
