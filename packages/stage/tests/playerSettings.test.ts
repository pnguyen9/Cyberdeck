import { describe, expect, it } from 'vitest'
import { DEFAULT_BINDINGS } from '../src/input/bindings'
import { createStorageSettingsStore } from '../src/platform/storageSettingsStore'
import { defaultPlayerSettings, drawnTextScale, parsePlayerSettings } from '../src/settings/playerSettings'
import { memoryStorage } from './memoryStorage'

const defaults = defaultPlayerSettings(null)

describe('player settings', () => {
    it('keeps what was chosen', () => {
        const chosen = {
            ...defaults,
            textSpeed: 0,
            musicVolume: 0.2,
            voiceVolume: 0.5,
            interfaceScale: 1.5 as const,
            textScale: 1.5 as const,
            readableFont: true,
            strongContrast: true,
            readAloud: true,
            untimedChoices: true,
            showKeys: true,
            rememberOption: true,
            bindings: { ...DEFAULT_BINDINGS, skip: [{ type: 'key', code: 'Tab' }] },
        }

        expect(parsePlayerSettings(JSON.parse(JSON.stringify(chosen)), null)).toEqual(chosen)
    })

    it('takes the default for what is missing or damaged, and for actions newer than the settings', () => {
        const settings = parsePlayerSettings({
            textSpeed: 9999,
            soundVolume: 'loud',
            bindings: { advance: [{ type: 'key', code: 'KeyX' }, { type: 'mouseButton', button: 42 }, 'Space'] },
        }, null)

        expect(settings.textSpeed).toBe(defaults.textSpeed)
        expect(settings.soundVolume).toBe(defaults.soundVolume)
        // Settings kept before voices and accessibility existed.
        expect(settings.voiceVolume).toBe(defaults.voiceVolume)
        expect(parsePlayerSettings({ textScale: 3, readAloud: 'yes', rememberOption: 'yes' }, null))
            .toMatchObject({ textScale: 1, readAloud: false, rememberOption: false })
        expect(settings.bindings.advance).toEqual([{ type: 'key', code: 'KeyX' }])
        expect(settings.bindings.hideText).toEqual(DEFAULT_BINDINGS.hideText)
        expect(parsePlayerSettings('nonsense', null)).toEqual(defaults)
    })

    it('keeps the interface size, at 100 % for settings written before it, the text size unchanged', () => {
        expect(parsePlayerSettings({ textScale: 1.25 }, null)).toMatchObject({ interfaceScale: 1, textScale: 1.25 })
        expect(parsePlayerSettings({ interfaceScale: 1.5 }, null).interfaceScale).toBe(1.5)
        expect(parsePlayerSettings({ interfaceScale: 3 }, null).interfaceScale).toBe(1)
        expect(parsePlayerSettings({ interfaceScale: '2' }, null).interfaceScale).toBe(1)
    })

    it('draws the text at the interface size times the text size, never more than twice a game’s own', () => {
        expect(drawnTextScale({ interfaceScale: 1, textScale: 1.5 })).toBe(1.5)
        expect(drawnTextScale({ interfaceScale: 1.25, textScale: 1.25 })).toBe(1.25)
        expect(drawnTextScale({ interfaceScale: 1.25, textScale: 1.5 })).toBe(1.5)
        expect(drawnTextScale({ interfaceScale: 1.5, textScale: 1.25 })).toBe(1.5)
    })

    it('keeps the choice of motion, as the system asks unless chosen', () => {
        expect(parsePlayerSettings({}, null).motion).toBe('system')
        expect(parsePlayerSettings({ motion: 'less' }, null).motion).toBe('less')
        expect(parsePlayerSettings({ motion: 'wobbly' }, null).motion).toBe('system')
    })

    it('keeps the name plate put at the left unless the player chose how it moves', () => {
        expect(parsePlayerSettings({}, null)).toMatchObject({ namePlateMotion: 'fixed', namePlatePlace: 'left' })
        expect(parsePlayerSettings({ namePlateMotion: 'jump' }, null).namePlateMotion).toBe('jump')
        expect(parsePlayerSettings({ namePlateMotion: 'fixed', namePlatePlace: 'right' }, null))
            .toMatchObject({ namePlateMotion: 'fixed', namePlatePlace: 'right' })
        expect(parsePlayerSettings({ namePlateMotion: 'swirl' }, null).namePlateMotion).toBe('fixed')
    })

    it('reads a sliding plate written while sliding was the default as that default, and one chosen since as a choice', () => {
        expect(parsePlayerSettings({ namePlateMotion: 'slide', namePlatePlace: 'left' }, null).namePlateMotion).toBe('fixed')
        expect(parsePlayerSettings({ namePlateMotion: 'slide', namePlateStaysByDefault: true }, null).namePlateMotion).toBe('slide')
        const storage = memoryStorage()
        const store = createStorageSettingsStore(() => storage, 'settings', () => null)

        store.write({ ...defaults, namePlateMotion: 'slide' })
        expect(store.read().namePlateMotion).toBe('slide')
    })

    it('keeps how the menu buttons show, folded by hand and unfolded for settings written before it', () => {
        expect(parsePlayerSettings({}, null)).toMatchObject({ menuButtons: 'byHand', menuFolded: false })
        expect(parsePlayerSettings({ menuButtons: 'always' }, null).menuButtons).toBe('always')
        expect(parsePlayerSettings({ menuButtons: 'byHand', menuFolded: true }, null))
            .toMatchObject({ menuButtons: 'byHand', menuFolded: true })
        expect(parsePlayerSettings({ menuButtons: 'whenNeeded' }, null).menuButtons).toBe('whenNeeded')
        expect(parsePlayerSettings({ menuButtons: 'sometimes', menuFolded: 'yes' }, null))
            .toMatchObject({ menuButtons: 'byHand', menuFolded: false })
    })

    it('gives settings written before the menu could fold its key, unless another action holds it', () => {
        expect(parsePlayerSettings({ keysOnLayout: true, bindings: {} }, null).bindings.foldMenu).toEqual(DEFAULT_BINDINGS.foldMenu)
        const taken = parsePlayerSettings({ keysOnLayout: true, bindings: { log: [{ type: 'key', code: 'KeyB' }] } }, null)

        expect(taken.bindings.foldMenu).toEqual([])
    })

    it('are kept in a storage, the defaults standing in when it cannot be read', () => {
        const store = createStorageSettingsStore(() => memoryStorage(), 'settings', () => null)

        expect(store.read()).toEqual(defaults)
        const storage = memoryStorage()
        const kept = createStorageSettingsStore(() => storage, 'settings', () => null)

        expect(kept.write({ ...defaults, textSpeed: 90 })).toBe(true)
        expect(kept.read().textSpeed).toBe(90)
        const broken = createStorageSettingsStore(() => { throw new Error('blocked') }, 'settings', () => null)

        expect(broken.read()).toEqual(defaults)
        expect(broken.write(defaults)).toBe(false)
    })
    it('gives the defaults of the player\'s keyboard to actions on the US defaults, keeping the others', () => {
        // On AZERTY, the key at KeyQ prints A, the key at Semicolon prints M.
        const azerty = new Map([['KeyQ', 'a'], ['KeyA', 'q'], ['Semicolon', 'm'], ['KeyM', ','], ['KeyL', 'l']])
        const settings = parsePlayerSettings(
            { bindings: { auto: [{ type: 'key', code: 'KeyA' }], skip: [{ type: 'key', code: 'KeyA' }] } },
            azerty,
        )

        expect(settings.bindings.auto).toEqual([{ type: 'key', code: 'KeyQ' }])
        expect(settings.bindings.map).toEqual([{ type: 'key', code: 'Semicolon' }])
        expect(settings.bindings.log).toEqual([{ type: 'key', code: 'KeyL' }])
        expect(settings.bindings.skip).toEqual([{ type: 'key', code: 'KeyA' }])
        expect(parsePlayerSettings({}, azerty).showKeys).toBe(false)
    })

    it('moves US defaults once: keys the player put back at their US places stay there', () => {
        const azerty = new Map([['KeyQ', 'a'], ['KeyA', 'q']])

        expect(parsePlayerSettings({ keysOnLayout: true, bindings: { auto: [{ type: 'key', code: 'KeyA' }] } }, azerty).bindings.auto).toEqual([
            { type: 'key', code: 'KeyA' },
        ])
    })

    it('gives no default input that another action of the player holds', () => {
        // A player who put Hide text on M before Map existed.
        const fromBeforeMap = parsePlayerSettings({ keysOnLayout: true, bindings: { hideText: [{ type: 'key', code: 'KeyM' }] } }, null)

        expect(fromBeforeMap.bindings.map).toEqual([])
        expect(fromBeforeMap.bindings.hideText).toEqual([{ type: 'key', code: 'KeyM' }])
        // Settings from before the routes had a key of their own: R opens them, unless the player gave it to something else.
        const map = [{ type: 'key', code: 'KeyM' }]

        expect(parsePlayerSettings({ keysOnLayout: true, bindings: { map } }, null).bindings.routes).toEqual([{ type: 'key', code: 'KeyR' }])
        const taken = parsePlayerSettings({ keysOnLayout: true, bindings: { map, log: [{ type: 'key', code: 'KeyR' }] } }, null)

        expect([taken.bindings.routes, taken.bindings.map]).toEqual([[], map])
        // On AZERTY, Skip on the key printing A, Auto on the US default: Auto keeps no key rather than share it.
        const azerty = new Map([['KeyQ', 'a'], ['KeyA', 'q']])
        const fromUsKeys = parsePlayerSettings(
            { bindings: { skip: [{ type: 'key', code: 'KeyQ' }], auto: [{ type: 'key', code: 'KeyA' }] } },
            azerty,
        )

        expect([fromUsKeys.bindings.skip, fromUsKeys.bindings.auto]).toEqual([[{ type: 'key', code: 'KeyQ' }], []])
        // A grid's input is no everyday action's.
        expect(
            parsePlayerSettings({ keysOnLayout: true, bindings: { fullscreen: [{ type: 'key', code: 'KeyG' }] } }, null).bindings.markTile,
        ).toEqual(DEFAULT_BINDINGS.markTile)
    })
})
