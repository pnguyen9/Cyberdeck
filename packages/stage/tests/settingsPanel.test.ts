import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { messagesIn } from '../src/i18n/messages'
import { DEFAULT_BINDINGS, describeInput } from '../src/input/bindings'
import type { PageInputs, PressedInput } from '../src/input/playerPage'
import { DEFAULT_CHOICES, TEXT_SPEED_RANGE, type PlayerSettings } from '../src/settings/playerSettings'
import { useSettingsPanel } from '../src/settings/useSettingsPanel'
import { useSettingsScreen } from '../src/settings/useSettingsScreen'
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
    namePlateMotion: 'jump',
    namePlatePlace: 'right',
    motion: 'less',
    showKeys: true,
    rememberOption: true,
    menuButtons: 'always',
    bindings: { ...DEFAULT_BINDINGS, log: [] },
}

/** The panel over a fake page, which hands over the input a test presses while it is listened to. */
function panelOver(settings: PlayerSettings, options: { locale?: 'en' | 'fr'; isLayoutKnown?: boolean; canReadAloud?: boolean } = {}) {
    const shown = ref(settings)
    const layout = options.isLayoutKnown === true ? new Map<string, string>() : null
    let take: ((input: PressedInput) => void) | null = null
    const panel = inScope(() => useSettingsPanel({
        settings: shown,
        text: () => messagesIn(options.locale ?? 'en').settings,
        layout: () => layout,
        describeInput: input => describeInput(input, 'en', layout),
        page: {
            takeNextInput: taker => {
                take = taker
                return () => {
                    take = null
                }
            },
        },
        canReadAloud: options.canReadAloud ?? true,
    }))
    const press = (input: PressedInput) => take?.(input)

    return { shown, panel, press }
}

describe('the settings panel', () => {
    it('keeps the scrolling keys for the category shown, scrolling it, and leaves the others to the story', () => {
        const { panel } = panelOver(CHANGED)

        expect(panel.pressKey('PageDown')).toBe('contained')
        expect(panel.pressKey('KeyA')).toBe('unused')
    })

    it('shows each volume as a whole percent, in the player\'s language', () => {
        const { panel } = panelOver(CHANGED, { locale: 'fr' })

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

        expect(panel.choices.value.interfaceScale.map(choice => choice.label)).toEqual(['100%', '125%', '150%'])
        expect(panel.choices.value.textScale.map(choice => choice.value)).toEqual([1, 1.25, 1.5])
        expect(panel.textSizeHelp.value).toBe(messagesIn('en').settings.textSizeHelp({ size: '150%' }))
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

    it('names the choices offered as buttons in the player\'s language', () => {
        const { panel } = panelOver(CHANGED, { locale: 'fr' })

        expect(panel.choices.value.menuButtons).toEqual([
            { value: 'always', label: messagesIn('fr').settings.menuButtonsChoices.always },
            { value: 'byHand', label: messagesIn('fr').settings.menuButtonsChoices.byHand },
            { value: 'whenNeeded', label: messagesIn('fr').settings.menuButtonsChoices.whenNeeded },
        ])
        expect(panel.choices.value.motion.map(choice => choice.label)).toEqual(Object.values(messagesIn('fr').settings.motions))
    })

    it('puts the text speed\'s slider at its fastest while the text shows at once', () => {
        const { panel } = panelOver(CHANGED)

        expect(panel.textSpeed.value).toEqual({ value: 90, label: messagesIn('en').settings.speed({ charactersPerSecond: 90 }) })
        panel.setInstant(true)
        expect(panel.textSpeed.value).toEqual({ value: TEXT_SPEED_RANGE.fastest, label: messagesIn('en').settings.instant })
        expect(panel.autoSpeedLabel.value).toBe(`${messagesIn('en').settings.speed({ charactersPerSecond: 30 })} · ${messagesIn('en').settings.autoSpeedHelp}`)
    })

    it('tells whether the story can be read aloud here', () => {
        expect(panelOver(CHANGED).panel.readAloudHelp.value).toBe(messagesIn('en').settings.readAloudHelp)
        expect(panelOver(CHANGED, { canReadAloud: false }).panel.readAloudHelp.value).toBe(messagesIn('en').settings.readAloudUnavailable)
    })

    it('offers to fill the screen, or to leave it while the window fills it', () => {
        const { panel } = panelOver(CHANGED)

        expect([panel.fullscreenLabel(false), panel.fullscreenLabel(true)])
            .toEqual([messagesIn('en').settings.fullscreen, messagesIn('en').settings.leaveFullscreen])
    })

    it('shows one category at a time, named for a screen reader', () => {
        const { panel } = panelOver(CHANGED)

        expect(panel.category.value).toBe('general')
        expect(panel.categoryLabel.value).toBe(messagesIn('en').settings.categories.general)
        panel.chooseCategory('controls')
        expect(panel.category.value).toBe('controls')
        expect(panel.categoryLabel.value).toBe(messagesIn('en').settings.keys)
    })

    it('tells that keys are named as on a US keyboard where the layout is unknown, on the controls and under the keys shown', () => {
        const unknown = panelOver(CHANGED)
        const known = panelOver(CHANGED, { isLayoutKnown: true })

        expect(unknown.panel.showsKeyPositionsHint.value).toBe(true)
        expect(known.panel.showsKeyPositionsHint.value).toBe(false)
        expect(unknown.panel.notice.value).toBe('')
        unknown.panel.chooseCategory('controls')
        known.panel.chooseCategory('controls')
        expect(unknown.panel.notice.value).toBe(messagesIn('en').settings.keyPositions)
        expect(known.panel.notice.value).toBe('')
    })

    it('lists each action\'s inputs, and gives one to the action listening, telling what changed', () => {
        const { shown, panel, press } = panelOver(CHANGED, { isLayoutKnown: true })
        const logRow = () => panel.keyRows.value.find(row => row.action === 'log')

        expect(logRow()).toMatchObject({
            label: messagesIn('en').settings.actions.log,
            isListening: false,
            addLabel: messagesIn('en').settings.addKey,
            inputs: [],
        })
        panel.listen('log')
        expect(logRow()).toMatchObject({ isListening: true, addLabel: messagesIn('en').settings.pressInput })
        press({ type: 'key', code: 'KeyL' })
        expect(shown.value.bindings.log).toEqual([{ type: 'key', code: 'KeyL' }])
        expect(logRow()?.inputs).toEqual([{
            id: JSON.stringify({ type: 'key', code: 'KeyL' }),
            input: { type: 'key', code: 'KeyL' },
            name: 'L',
            removeLabel: messagesIn('en').settings.removeInput({ input: 'L' }),
        }])
        expect(panel.notice.value).toBe(messagesIn('en').settings.inputNowDoes({ input: 'L', action: messagesIn('en').settings.actions.log }))
    })
})

describe('the settings screen', () => {
    function screenListening() {
        const listening: PageInputs[] = []
        const closed: string[] = []

        inScope(() => useSettingsScreen({
            page: {
                listenToInputs: inputs => {
                    listening.push(inputs)
                    return () => listening.splice(listening.indexOf(inputs), 1)
                },
            },
            close: () => closed.push('close'),
        }))
        return { listening, closed }
    }

    function keyPress(code: string) {
        return { code, timeStamp: 0, isRepeat: false, isPlain: true, focus: 'other' as const }
    }

    it('closes on Escape without taking the key, and leaves the other keys alone', () => {
        const { listening, closed } = screenListening()

        expect(listening[0]?.pressKey(keyPress('KeyA'))).toBe(false)
        expect(closed).toEqual([])
        expect(listening[0]?.pressKey(keyPress('Escape'))).toBe(false)
        expect(closed).toEqual(['close'])
    })

    it('stops listening to the page with its scope', () => {
        const { listening } = screenListening()

        stopScopes()
        expect(listening).toEqual([])
    })
})
