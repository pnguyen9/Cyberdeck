import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { provideLocale, storyLocale, type Locale } from '../src/i18n/locale'
import { messagesIn } from '../src/i18n/messages'
import type { PlayerOptions, PlayerProps } from '../src/player/playerOptions'
import { usePlayerControls } from '../src/player/usePlayerControls'
import { usePlayerGame } from '../src/player/usePlayerGame'
import { LONGEST_MOTION_MILLISECONDS } from '../src/player/useSceneMotion'
import { createStorageSaveStore } from '../src/platform/storageSaveStore'
import { defaultPlayerSettings } from '../src/settings/playerSettings'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { fakePictureSurroundings, fakePlayerSurroundings } from './fakeSurroundings'
import { memoryStorage } from './memoryStorage'
import { mountWithoutPage, unmountAll } from './mountWithoutPage'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)
afterEach(unmountAll)

const STORY = ['Hello.', 'Next.', '[choice: Door]', '> Left = Left', '> Right = Right', 'After.', '[ending: Gone]']

/** What `create` makes in a component whose application provides `locale`. */
function speaking<Presenter>(locale: Locale, create: () => Presenter): Presenter {
    const made: Presenter[] = []
    const Player = defineComponent(() => {
        made.push(inScope(create))
        return () => null
    })

    mountWithoutPage(defineComponent(() => {
        provideLocale(ref(locale))
        return () => h(Player)
    }))
    const [presenter] = made

    if (presenter === undefined) {
        throw new Error('The component was not set up')
    }
    return presenter
}

/**
 * A player's game and controls over the fake timers and a story, its pages shown whole at once, with
 * what it told the application. The game is started, its progress read from an empty store.
 */
async function playerOver(lines: string[], props: Partial<PlayerProps> = {}) {
    const timers = createFakeTimers()
    const told: string[] = []
    const options: PlayerOptions = {
        props: {
            story: storyFromText(lines),
            saveStore: createStorageSaveStore(() => memoryStorage(), 'test:'),
            resumeFrom: null,
            resumesFromMap: false,
            canOpenMap: true,
            canInspect: false,
            ignoresLocks: false,
            skipsUnread: false,
            ...props,
        },
        settings: ref({ ...defaultPlayerSettings(null), textSpeed: 0 }),
        outputs: {
            leave: () => told.push('leave'),
            map: () => told.push('map'),
            newGame: language => told.push(`new game in ${language}`),
            ownSettings: isOwn => told.push(isOwn ? 'own settings' : 'profile settings'),
        },
        parts: {
            viewport: ref(null),
            textBox: () => undefined,
            messageBox: () => undefined,
            quickMenu: () => undefined,
            choiceMenu: () => undefined,
            leaveButton: () => undefined,
            stageLayers: () => null,
            partyRow: () => null,
            partyColumns: () => [],
            foesRow: () => null,
            endScreen: () => null,
            choiceBackOut: () => null,
        },
    }
    const surroundings = fakePlayerSurroundings(timers)
    // The applications provide the story's language to the player, over their own, English here.
    const { game, controls } = speaking(storyLocale(options.props.story.project, 'en'), () => {
        const created = usePlayerGame(options, surroundings, fakePictureSurroundings(), () => createdControls.input, () => false, () => undefined)
        const createdControls = usePlayerControls(options, surroundings, created, { toggleFullscreen: () => told.push('full screen') })

        return { game: created, controls: createdControls }
    })

    await game.session.start()
    await timers.pass(0)
    const pageText = () => game.playback.page.value?.text ?? null

    /** Moves on until the page shows `text`. */
    async function readUntil(text: string) {
        for (let pressed = 0; pageText() !== text && pressed < lines.length; pressed++) {
            game.playback.advance()
            await timers.pass(0)
        }
        expect(pageText()).toBe(text)
    }
    return { timers, game, controls, told, pageText, readUntil, settings: options.settings }
}

const escape = { code: 'Escape', timeStamp: Number.POSITIVE_INFINITY, isRepeat: false, isPlain: true, focus: 'other' } as const

describe('leaving', () => {
    it('is asked about first, by the key or the button, and Escape again stays', async () => {
        const { game, controls, told, pageText } = await playerOver(STORY)

        controls.input.startListening()
        controls.input.pressKey(escape)
        expect(game.panels.openPanel.value).toBe('leave')
        controls.input.pressKey(escape)
        expect(game.panels.openPanel.value).toBe('none')
        controls.askToLeave()
        expect(game.panels.openPanel.value).toBe('leave')
        expect(told).toEqual([])
        expect(pageText()).toBe('Hello.')
        controls.leave()
        expect(told).toEqual(['leave'])
    })

    it('stops skipping and auto mode by the button too: the page stays the one asked about', async () => {
        const { game, controls, timers, pageText } = await playerOver(STORY, { skipsUnread: true })

        game.playback.toggleSkipping()
        expect(game.playback.isSkipping.value).toBe(true)
        controls.askToLeave()
        await timers.pass(1000)
        expect(pageText()).toBe('Hello.')
        expect(game.playback.isSkipping.value).toBe(false)
        controls.input.startListening()
        controls.input.pressKey(escape)
        game.playback.toggleAuto()
        controls.askToLeave()
        expect(game.playback.isAuto.value).toBe(false)
    })

    it('stops the party walking on by a key held down', async () => {
        const corridor = ['[dungeon: Cellar]', '# # # # # # # #', '# S . . . . D #', '# # # # # # # #', '[end]', '[at D: way out = Drain]',
            '[walk: Cellar from S facing east]', 'Out.']
        const { game, controls, timers } = await playerOver(corridor)
        const position = () => game.walk.shownScenes.value[0]?.scene.key

        game.walk.hold('forward')
        await timers.pass(0)
        controls.askToLeave()
        const positionAsked = position()

        expect(positionAsked).toBeDefined()
        await timers.pass(3000)
        expect(position()).toEqual(positionAsked)
        expect(game.panels.openPanel.value).toBe('leave')
    })

    it('is done at once when the game is over, or by an author testing the story', async () => {
        const { game, controls, told } = await playerOver(['Hello.'])

        game.playback.advance()
        expect(game.playback.snapshot.value.step.type).toBe('end')
        controls.askToLeave()
        expect(told).toEqual(['leave'])

        const preview = await playerOver(STORY, { canInspect: true })

        preview.controls.askToLeave()
        expect(preview.told).toEqual(['leave'])
    })
})

describe('a panel opened from the menu', () => {
    it('stops skipping, so that the page stays the one it was opened on', async () => {
        const { game, controls, timers, pageText } = await playerOver(STORY, { skipsUnread: true })

        game.playback.toggleSkipping()
        controls.openLog()
        await timers.pass(1000)
        expect(pageText()).toBe('Hello.')
    })
})

describe('the routes explored', () => {
    it('is offered once a choice was reached', async () => {
        const { game, controls, readUntil } = await playerOver(STORY)

        expect(controls.isRoutesOffered.value).toBe(false)
        await readUntil('Next.')
        game.playback.advance()
        expect(game.playback.choice.value).not.toBeNull()
        expect(controls.isRoutesOffered.value).toBe(true)
    })

    it('is offered from the start to an author testing the story, and never where the application has none', async () => {
        expect((await playerOver(STORY, { canInspect: true })).controls.isRoutesOffered.value).toBe(true)

        const { game, controls, readUntil } = await playerOver(STORY, { canOpenMap: false, canInspect: true })

        await readUntil('Next.')
        game.playback.advance()
        expect(controls.isRoutesOffered.value).toBe(false)
    })

    it('is opened by the application, and so is leaving once confirmed', async () => {
        const { controls, told } = await playerOver(STORY)

        controls.openRoutes()
        controls.leave()
        expect(told).toEqual(['map', 'leave'])
    })
})

describe('a panel opened while the party steps onto a mark', () => {
    const FIGHT = [
        '[dungeon: Cellar]', '# # # # #', '# S K D #', '# # # # #', '[end]', '[at K: play Rats]', '[at D: way out = Drain]',
        '[walk: Cellar from S facing east]', 'Out.', '# Scene: Rats', '[game mode]', 'Rats!',
    ]

    it('holds back the scene of the mark until it closes', async () => {
        const { game, controls, timers, pageText } = await playerOver(FIGHT)

        game.walk.press('forward')
        controls.openMap()
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect([game.panels.openPanel.value, pageText()]).toEqual(['map', null])
        game.panels.close()
        expect(pageText()).toBe('Rats!')
    })

    it('closed before the step ends, leaves the step to end first', async () => {
        const { game, controls, timers, pageText } = await playerOver(FIGHT)

        game.walk.press('forward')
        controls.openMap()
        game.panels.close()
        expect(pageText()).toBeNull()
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(pageText()).toBe('Rats!')
    })

    it('is refused for saves where the scene forbids them', async () => {
        const { game } = await playerOver(FIGHT)

        game.walk.press('forward')
        await game.saves.openSlots('save')
        expect(game.panels.openPanel.value).toBe('none')
        expect(game.notice.value).not.toBeNull()
    })
})

describe('the dungeon map', () => {
    const WALK = ['[dungeon: Cellar]', '# # # #', '# S D #', '# # # #', '[end]', '[at D: way out = Drain]', '[walk: Cellar from S facing east]', 'Out.']

    it('is offered during a walk only, even where the application shows no routes', async () => {
        const { game, controls, told } = await playerOver(WALK, { canOpenMap: false })

        expect(controls.walkButtons.value.map).toBe('offered')
        expect(controls.isRoutesOffered.value).toBe(false)
        controls.openMap()
        expect(game.panels.openPanel.value).toBe('map')
        expect(told).toEqual([])
        controls.openRoutes()
        expect(told).toEqual(['map'])
        expect((await playerOver(STORY, { canInspect: true })).controls.walkButtons.value.map).toBe('hidden')
    })

    it('takes the place of the Routes button for the whole walk, the routes still offered by their key and tab', async () => {
        const { game, controls, timers } = await playerOver(WALK, { canInspect: true })

        expect([controls.isRoutesOffered.value, controls.isRoutesButtonShown.value, controls.walkButtons.value.map]).toEqual([true, false, 'offered'])
        game.walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect([controls.isRoutesOffered.value, controls.isRoutesButtonShown.value, controls.walkButtons.value.map]).toEqual([true, true, 'hidden'])
    })

    it('closes once the walk is over', async () => {
        const { game, controls, timers } = await playerOver(WALK)

        controls.openMap()
        game.playback.walk('forward')
        game.playback.arrive()
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(game.playback.page.value?.text).toBe('Out.')
        expect(game.panels.openPanel.value).toBe('none')
    })
})

describe('a scene a walk plays', () => {
    const CAMP = [
        '[party: Bryn]',
        '[dungeon: Cellar]', '# # # #', '# S D #', '# # # #', '[end]', '[at D: way out = Drain]',
        '[walk: Cellar from S facing east, menu Camp]', 'Out.',
        '# Scene: Camp', 'The party rests.',
    ]

    it('keeps the Map and Party buttons shown, dimmed until the walk comes back', async () => {
        const { game, controls, timers } = await playerOver(CAMP)

        expect(controls.walkButtons.value).toEqual({ map: 'offered', party: 'offered' })
        game.walk.openMenu()
        await timers.pass(0)
        expect(game.playback.page.value?.text).toBe('The party rests.')
        expect(controls.walkButtons.value).toEqual({ map: 'dimmed', party: 'dimmed' })
    })

    it('asks an author before leaving the preview during the walk or its scenes, and no more once the walk is over', async () => {
        const { game, controls, timers, told } = await playerOver(CAMP, { canInspect: true })

        controls.input.startListening()
        controls.input.pressKey(escape)
        expect(game.panels.openPanel.value).toBe('leave')
        controls.input.pressKey(escape)
        expect(game.panels.openPanel.value).toBe('none')
        game.walk.openMenu()
        await timers.pass(0)
        controls.input.pressKey(escape)
        expect(game.panels.openPanel.value).toBe('leave')
        controls.input.pressKey(escape)
        expect(told).toEqual([])
        game.playback.advance()
        game.walk.press('forward')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(game.playback.page.value?.text).toBe('Out.')
        controls.input.pressKey(escape)
        expect(told).toEqual(['leave'])
    })
})

describe('the log', () => {
    it('opens filled with the pages read and the options picked before the page shown', async () => {
        const { game, controls, pageText, readUntil } = await playerOver(STORY)

        await readUntil('Next.')
        game.playback.advance()
        game.playback.choose(game.playback.choice.value?.options[0]?.id ?? '')
        expect(pageText()).toBe('After.')
        controls.openLog()
        expect(game.panels.openPanel.value).toBe('log')
        expect(controls.backlogLines.value).toMatchObject([
            { text: 'Hello.', isChoice: false },
            { text: 'Next.', isChoice: false },
            { text: 'Left', isChoice: true },
        ])
    })

    it('goes back to a line picked, and closes', async () => {
        const { game, controls, pageText, readUntil } = await playerOver(STORY)

        await readUntil('Next.')
        controls.openLog()
        controls.goBackTo(controls.backlogLines.value[0]?.stopIndex ?? -1)
        expect(pageText()).toBe('Hello.')
        expect(game.panels.openPanel.value).toBe('none')
    })

    it('stays open where the story forbids going back, the page as it was', async () => {
        const { game, controls, pageText, readUntil } = await playerOver(['[no going back]', ...STORY])

        await readUntil('Next.')
        controls.openLog()
        controls.goBackTo(controls.backlogLines.value[0]?.stopIndex ?? -1)
        expect(pageText()).toBe('Next.')
        expect(game.panels.openPanel.value).toBe('log')
    })
})

describe('what the game tells the player', () => {
    it('notes why going back is refused where the story forbids it', async () => {
        const { game, readUntil } = await playerOver(['[no going back]', ...STORY])

        await readUntil('Next.')
        game.playback.goBack()
        expect(game.notice.value).toBe(game.screen.lockedNote.value)
        expect(game.notice.value).not.toBeNull()
    })

    it('notes that only text already read is skipped', async () => {
        const { game } = await playerOver(STORY)

        game.playback.toggleSkipping()
        expect(game.notice.value).toBe(messagesIn('en').player.skipsReadTextOnly)
    })

    it('counts the endings reached on the end screen, for a story that has endings', async () => {
        const { game, readUntil } = await playerOver(STORY)

        expect(game.endingsLine.value).toBe('Endings reached: 0 of 1')
        await readUntil('Next.')
        game.playback.advance()
        game.playback.choose(game.playback.choice.value?.options[0]?.id ?? '')
        await readUntil('After.')
        game.playback.advance()
        expect(game.playback.snapshot.value.step.type).toBe('end')
        expect(game.endingsLine.value).toBe('Endings reached: 1 of 1')

        const { game: withoutEndings } = await playerOver(['Hello.'])

        expect(withoutEndings.endingsLine.value).toBeNull()
    })
})

describe('the settings scope', () => {
    it('is offered with the game\'s name when the application says whose the settings are', async () => {
        expect((await playerOver(STORY, { settingsOf: 'game' })).controls.settingsScope.value).toEqual({ gameName: 'Test', isOwn: true })
        expect((await playerOver(STORY, { settingsOf: 'profile' })).controls.settingsScope.value).toEqual({ gameName: 'Test', isOwn: false })
    })

    it('is not offered where the application does not say', async () => {
        expect((await playerOver(STORY)).controls.settingsScope.value).toBeNull()
    })
})

describe('the option picked last', () => {
    const TWO_CHOICES = ['[choice: Door]', '> Left = Left', '> Middle = Middle', '> Right = Right', '[choice: Path]', '> Up = Up', '> Down = Down']

    it('is selected at its place in the next choice once the player asks for it, the last option where fewer show', async () => {
        const { game, controls, settings, timers } = await playerOver(TWO_CHOICES)

        settings.value = { ...settings.value, rememberOption: true }
        expect(controls.selectedOptionIndex.value).toBeNull()
        controls.chooseOption(game.playback.choice.value?.options[2]?.id ?? '')
        await timers.pass(0)
        expect(game.playback.choice.value?.options.map(option => option.text)).toEqual(['Up', 'Down'])
        expect(controls.selectedOptionIndex.value).toBe(1)
    })

    it('selects nothing while the setting is off, as by default', async () => {
        const { game, controls, timers } = await playerOver(TWO_CHOICES)

        controls.chooseOption(game.playback.choice.value?.options[1]?.id ?? '')
        await timers.pass(0)
        expect(game.playback.choice.value).not.toBeNull()
        expect(controls.selectedOptionIndex.value).toBeNull()
    })
})

describe('a game in another language than the player\'s', () => {
    const WALK = ['[game mode]', '[dungeon: Cellar]', '# # # #', '# S D #', '# # # #', '[end]', '[at D: way out = Drain]',
        '[walk: Cellar from S facing east]', 'Out.']

    /** The walk as a story in French, in a game of two languages, which the player plays under an English interface. */
    function inFrench(lines: string[]) {
        const story = storyFromText(lines)

        return { ...story, project: { ...story.project, locale: 'fr', languages: ['en', 'fr'] } }
    }

    it('writes its own lines in the game\'s language, the walk, its place and the log, and its menus alike', async () => {
        const { game, controls, timers } = await playerOver(WALK, { story: inFrench(WALK) })

        expect(game.walk.description.value).toBe('Lieu\u00a0: Cellar. Face à l’est. Un mur à 2 cases. Un mur à gauche, un mur à droite.')
        expect(game.walkPlace.shown.value?.points.map(point => point.letter)).toEqual(['N', 'E', 'S', 'O'])
        game.walk.press('forward')
        // The step is seen whole before the way out it reaches is taken.
        expect(game.playback.snapshot.value.step.type).toBe('walk')
        await timers.pass(LONGEST_MOTION_MILLISECONDS)
        expect(game.playback.page.value?.text).toBe('Out.')
        controls.openLog()
        expect(controls.backlogLines.value.map(line => line.text)).toEqual(['Entrée dans Cellar', 'Sortie par Drain'])
        expect(game.messages.value.player.log).toBe('Historique')
    })

    it('offers its languages in its settings, the default one chosen until the player picks another, kept in the progress', async () => {
        const { game, controls } = await playerOver(STORY, { story: inFrench(STORY), defaultLanguage: 'en' })

        expect(controls.languageMenu.value).toEqual({
            languages: [{ code: 'en', name: 'English' }, { code: 'fr', name: 'français' }],
            chosen: 'en',
        })
        const picking = controls.pickLanguage('fr')

        expect(controls.languageMenu.value?.chosen).toBe('fr')
        await picking
        expect(controls.languageMenu.value?.chosen).toBe('fr')
        expect(game.playerProgress.progress.value.language).toBe('fr')
        // The language is still there once the story records what is reached.
        game.playback.advance()
        expect(game.playerProgress.progress.value.language).toBe('fr')
    })

    it('starts its new game in the language picked', async () => {
        const { controls, told } = await playerOver(['Hello.'], { story: inFrench(['Hello.']), defaultLanguage: 'fr' })

        await controls.pickLanguage('en')
        await controls.newGameQuestion.startNewGame()
        await controls.newGameQuestion.startNewGame()
        expect(told).toEqual(['own settings', 'new game in en'])
    })

    it('takes the default language with the profile\'s settings, whatever was picked', async () => {
        const { controls } = await playerOver(STORY, { story: inFrench(STORY), defaultLanguage: 'en', settingsOf: 'profile' })

        await controls.pickLanguage('fr')
        expect(controls.languageMenu.value?.chosen).toBe('en')
    })

    it('stays in the language before, its settings as they were, and says so, when the one picked cannot be written', async () => {
        const saveStore = { ...createStorageSaveStore(() => memoryStorage(), 'test:'), writeProgress: () => Promise.resolve(false) }
        const { game, controls, told } = await playerOver(STORY, { story: inFrench(STORY), defaultLanguage: 'en', saveStore })

        await controls.pickLanguage('fr')
        expect(controls.languageMenu.value?.chosen).toBe('en')
        expect(told).toEqual([])
        expect(game.notice.value).toBe('La langue du jeu n’a pas pu être changée. Réessayez dans un instant.')
        // One picked while another is still being written goes back to the language kept, not to the other.
        await Promise.all([controls.pickLanguage('fr'), controls.pickLanguage('en')])
        expect(controls.languageMenu.value?.chosen).toBe('en')
    })

    it('offers no language for a game of one, nor where the application does not say which a new game takes', async () => {
        expect((await playerOver(STORY, { defaultLanguage: 'en' })).controls.languageMenu.value).toBeNull()
        expect((await playerOver(STORY, { story: inFrench(STORY) })).controls.languageMenu.value).toBeNull()
    })
})
