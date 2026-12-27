import { afterEach, describe, expect, it } from 'vitest'
import { effectScope, ref, type EffectScope } from 'vue'
import { RuntimeError, StoryRuntime } from '@cyberdeck/core'
import { SKIP_INTERVAL_MILLISECONDS, TITLE_CARD_MILLISECONDS, usePlayback, type PlaybackRefusal } from '../src/playback/usePlayback'
import { AUTO_PAUSE_AFTER_VOICE_MILLISECONDS, AUTO_PAUSE_MILLISECONDS } from '../src/playback/useAutoMode'
import { messagesIn } from '../src/i18n/messages'
import type { Locale } from '../src/i18n/locale'
import { createFakeTimers } from './fakeTimers'
import { storyFromText } from './storyFromText'

/** 10 characters a second: one every 100 ms. */
const TEXT_SPEED = 10
/** 20 characters a second: a page of 6 is read in 300 ms. */
const AUTO_SPEED = 20

interface PlayOptions {
    textSpeed?: number
    showsTitleCards?: boolean
    ignoresLocks?: boolean
    wasPageRead?: boolean
    locale?: Locale
}

const scopes: EffectScope[] = []

afterEach(() => {
    scopes.splice(0).forEach(scope => scope.stop())
})

/** A playback over a story, its timers driven by the test, and what the rest of the player holds as refs. */
function play(lines: string[], options: PlayOptions = {}) {
    const runtime = new StoryRuntime(storyFromText(lines))
    const timers = createFakeTimers()
    const held = {
        isPanelOpen: ref(false),
        isTextHidden: ref(false),
        isVideoPlaying: ref(false),
        isVoicePlaying: ref(false),
        wasVoiceHeard: ref(false),
    }
    const refusals: PlaybackRefusal[] = []
    const picks: { optionId: string; isPlayersPick: boolean }[] = []
    const scope = effectScope()

    scopes.push(scope)
    const playback = scope.run(() => usePlayback({
        runtime,
        scheduler: timers.scheduler,
        clock: timers.clock,
        settings: () => ({ textSpeed: options.textSpeed ?? TEXT_SPEED, autoSpeed: AUTO_SPEED, untimedChoices: false }),
        showsTitleCards: () => options.showsTitleCards ?? false,
        ignoresLocks: () => options.ignoresLocks ?? false,
        skipsUnread: () => false,
        hasReachedEnding: () => false,
        wasPageRead: () => options.wasPageRead ?? false,
        isVideoPlaying: () => held.isVideoPlaying.value,
        isVoicePlaying: () => held.isVoicePlaying.value,
        wasVoiceHeard: () => held.wasVoiceHeard.value,
        isPanelOpen: () => held.isPanelOpen.value,
        isTextHidden: () => held.isTextHidden.value,
        stopMessages: () => messagesIn(options.locale ?? 'en').player.stopped,
        hooks: {
            onActed: () => undefined,
            onDecision: () => undefined,
            onChoosing: (optionId, isPlayersPick) => picks.push({ optionId, isPlayersPick }),
            onWentBack: () => undefined,
            onReturnedToPage: () => undefined,
            onRefused: refusal => refusals.push(refusal),
        },
    }))

    if (playback === undefined) {
        throw new Error('The effect scope ran nothing')
    }
    playback.decide(() => runtime.start(0))
    const pageText = () => playback.page.value?.text ?? null

    return { runtime, playback, timers, held, refusals, picks, pageText }
}

describe('typing', () => {
    it('types the page one character at a time, at the text speed', async () => {
        const { playback, timers } = play(['Hello.', 'Next.'])

        expect(playback.visibleLength.value).toBe(0)
        await timers.pass(100)
        expect(playback.visibleLength.value).toBe(1)
        await timers.pass(450)
        expect(playback.visibleLength.value).toBe(5)
        expect(playback.isTypingComplete.value).toBe(false)
        await timers.pass(50)
        expect(playback.isTypingComplete.value).toBe(true)
        expect(timers.waitingCount()).toBe(0)
    })

    it('shows the page whole at once at the speed 0', () => {
        const { playback } = play(['Hello.', 'Next.'], { textSpeed: 0 })

        expect(playback.isTypingComplete.value).toBe(true)
    })

    it('pauses at a [wait] written in the text for its time', async () => {
        const { playback, timers } = play(['Hi [wait: 1] there.'])

        await timers.pass(350)
        const lengthAtWait = playback.visibleLength.value

        expect(lengthAtWait).toBe('Hi '.length)
        await timers.pass(1000)
        expect(playback.visibleLength.value).toBe(lengthAtWait)
        await timers.pass(100)
        expect(playback.visibleLength.value).toBe(lengthAtWait + 1)
    })

    it('holds the text for a fade, not for one that leaves the screen as it is', async () => {
        const { playback, timers, pageText } = play(['[fade out: 1s]', 'Dark.', '[fade out: 1s]', 'Still.', '[fade in: 1s]', 'Light.'])

        await timers.pass(999)
        expect(playback.visibleLength.value).toBe(0)
        await timers.pass(101)
        expect(playback.visibleLength.value).toBe(1)
        playback.advance()
        playback.advance()
        expect(pageText()).toBe('Still.')
        await timers.pass(100)
        expect(playback.visibleLength.value).toBe(1)
        playback.advance()
        playback.advance()
        expect(pageText()).toBe('Light.')
        await timers.pass(100)
        expect(playback.visibleLength.value).toBe(0)
    })

    it('shows the whole page on the first press, and moves on with the next', async () => {
        const { playback, timers, pageText } = play(['Hello.', 'Next.'])

        await timers.pass(100)
        playback.advance()
        expect(playback.isTypingComplete.value).toBe(true)
        expect(pageText()).toBe('Hello.')
        playback.advance()
        expect(pageText()).toBe('Next.')
        expect(playback.visibleLength.value).toBe(0)
    })

    it('holds the text while a video plays, and goes on where it stopped once it ends', async () => {
        const { playback, timers, held } = play(['Hello.'])

        await timers.pass(200)
        held.isVideoPlaying.value = true
        playback.pauseTyping()
        await timers.pass(1000)
        expect(playback.visibleLength.value).toBe(2)
        held.isVideoPlaying.value = false
        playback.resumeTyping()
        await timers.pass(100)
        expect(playback.visibleLength.value).toBe(3)
    })
})

describe('auto mode', () => {
    /** Typed in 600 ms, then read in 300 ms after a pause. */
    const MOVES_ON_AT = 600 + AUTO_PAUSE_MILLISECONDS + 300

    it('moves on once the page is whole, after its reading time and a pause', async () => {
        const { playback, timers, pageText } = play(['Hello.', 'Next.', 'Last.'])

        playback.toggleAuto()
        await timers.pass(MOVES_ON_AT - 50)
        expect(pageText()).toBe('Hello.')
        await timers.pass(50)
        expect(pageText()).toBe('Next.')
    })

    it('waits while a panel is open, and starts its time again once it closes', async () => {
        const { playback, timers, held, pageText } = play(['Hello.', 'Next.'])

        playback.toggleAuto()
        await timers.pass(700)
        held.isPanelOpen.value = true
        await timers.pass(5000)
        expect(pageText()).toBe('Hello.')
        held.isPanelOpen.value = false
        await timers.pass(AUTO_PAUSE_MILLISECONDS + 300)
        expect(pageText()).toBe('Next.')
    })

    it('waits for a voice to end, then only a short pause', async () => {
        const { playback, timers, held, pageText } = play(['Hello.', 'Next.'])

        held.isVoicePlaying.value = true
        playback.toggleAuto()
        await timers.pass(5000)
        expect(pageText()).toBe('Hello.')
        held.isVoicePlaying.value = false
        held.wasVoiceHeard.value = true
        await timers.pass(AUTO_PAUSE_AFTER_VOICE_MILLISECONDS)
        expect(pageText()).toBe('Next.')
    })

    it('stops at the end, and when the player takes over on a page', async () => {
        const ended = play(['Hello.'])

        ended.playback.toggleAuto()
        await ended.timers.pass(MOVES_ON_AT)
        expect(ended.playback.snapshot.value.step.type).toBe('end')
        expect(ended.playback.isAuto.value).toBe(false)

        const { playback } = play(['Hello.'])

        playback.toggleAuto()
        playback.takeOverFromAuto()
        expect(playback.isAuto.value).toBe(false)
    })

    it('moves on by itself without counting as the player moving the story', async () => {
        const { playback, timers } = play(['Hello.', 'Next.'])

        playback.toggleAuto()
        await timers.pass(MOVES_ON_AT)
        expect(playback.isReachedByItself(playback.snapshot.value.step)).toBe(true)
        playback.stopAuto()
        playback.advance()
        playback.advance()
        expect(playback.isReachedByItself(playback.snapshot.value.step)).toBe(false)
    })
})

describe('skipping', () => {
    const READ_THEN_CHOICE = ['One.', 'Two.', '[choice: Door]', '> Left = Left', '> Right = Right', 'After.']

    it('passes pages read before, one each interval, and stops at a choice', async () => {
        const { playback, timers, pageText } = play(READ_THEN_CHOICE, { wasPageRead: true })

        playback.toggleSkipping()
        expect(playback.isSkipping.value).toBe(true)
        await timers.pass(SKIP_INTERVAL_MILLISECONDS)
        expect(pageText()).toBe('Two.')
        await timers.pass(SKIP_INTERVAL_MILLISECONDS)
        expect(playback.choice.value).not.toBeNull()
        expect(playback.isSkipping.value).toBe(false)
    })

    it('refuses text never read', () => {
        const { playback, refusals } = play(READ_THEN_CHOICE)

        playback.toggleSkipping()
        expect(playback.isSkipping.value).toBe(false)
        expect(refusals).toEqual(['readTextOnly'])
    })

    it('stops when auto mode starts', () => {
        const { playback } = play(READ_THEN_CHOICE, { wasPageRead: true })

        playback.toggleSkipping()
        playback.toggleAuto()
        expect(playback.isSkipping.value).toBe(false)
    })
})

describe('chapter title cards', () => {
    it('shows the title of a chapter started, then types its text', async () => {
        const { playback, timers } = play(['# Morning', 'Hello.'], { showsTitleCards: true })

        expect(playback.titleCard.value?.title).toBe('Morning')
        expect(playback.isHudShown.value).toBe(false)
        await timers.pass(TITLE_CARD_MILLISECONDS - 1)
        expect(playback.visibleLength.value).toBe(0)
        await timers.pass(101)
        expect(playback.titleCard.value).toBeNull()
        expect(playback.visibleLength.value).toBe(1)
    })

    it('starts the text at once when the title is passed', async () => {
        const { playback, timers } = play(['# Morning', 'Hello.'], { showsTitleCards: true })

        playback.dismissTitleCard()
        await timers.pass(100)
        expect(playback.visibleLength.value).toBe(1)
    })

    it('shows no title when the game does not', () => {
        const { playback } = play(['# Morning', 'Hello.'])

        expect(playback.titleCard.value).toBeNull()
    })
})

describe('timed choices', () => {
    const TIMED = ['[choice: Answer 1s]', '> Yes = Yes', '> … = Silent [timeout]', 'After.']

    it('takes the timeout option once the time runs out, as no pick of the player', async () => {
        const { playback, timers, picks } = play(TIMED)

        await timers.pass(999)
        expect(picks).toEqual([])
        await timers.pass(1)
        expect(picks).toEqual([{ optionId: expect.any(String) as string, isPlayersPick: false }])
        expect(playback.choice.value).toBeNull()
    })

    it('pauses the time while a panel covers the choice', async () => {
        const { playback, timers, held, picks } = play(TIMED)

        await timers.pass(400)
        held.isPanelOpen.value = true
        await timers.pass(5000)
        expect(picks).toEqual([])
        expect(playback.choiceTime.value?.leftMs).toBe(600)
        held.isPanelOpen.value = false
        await timers.pass(600)
        expect(picks).toHaveLength(1)
    })
})

describe('buttons that stay', () => {
    /** A menu that comes back after a pick with only staging on the way: a background, a wait, another. Rest leaves it. */
    const TURN = [
        'Ready.',
        '[loop]',
        '[choice: Action below, buttons stay]',
        '> Strike = Strike',
        '> Rest = Rest',
        '[bg: forest]',
        '[wait: 0.5]',
        '[bg: dusk]',
        '[if: Action is Rest]',
        '[break]',
        '[end]',
        '[end]',
        'Done.',
    ]

    /** The playback on the turn's menu, and a pick of one of its options by its text. */
    function onTheMenu(lines: string[]) {
        const played = play(lines, { textSpeed: 0 })

        played.playback.advance()
        const pick = (text: string) => {
            played.playback.choose(played.playback.choice.value?.options.find(option => option.text === text)?.id ?? '')
        }

        return { ...played, pick }
    }

    it('keeps the choice, held, while the staging after the pick plays, each wait in turn', async () => {
        const { runtime, playback, timers, pick } = onTheMenu(TURN)
        const choiceId = playback.choice.value?.id
        const stageBefore = playback.drawnStage.value

        pick('Strike')
        expect(playback.choice.value?.id).toBe(choiceId)
        expect(playback.isChoiceHeld.value).toBe(true)
        // The forest shows first, and the dusk only once the wait is over.
        expect(playback.drawnStage.value).not.toBe(stageBefore)
        expect(playback.drawnStage.value.backgroundId).not.toBe(runtime.snapshot.stage.backgroundId)
        await timers.pass(499)
        expect(playback.isChoiceHeld.value).toBe(true)
        await timers.pass(1)
        expect(playback.isChoiceHeld.value).toBe(false)
        expect(playback.drawnStage.value).toBe(runtime.snapshot.stage)
    })

    it('holds nothing on the way to a page, nor for a choice without the words', () => {
        const { playback, pick } = onTheMenu(TURN)

        pick('Rest')
        expect(playback.page.value?.text).toBe('Done.')
        expect(playback.isChoiceHeld.value).toBe(false)

        const plain = onTheMenu(TURN.map(line => line.replace(', buttons stay', '')))

        plain.pick('Strike')
        expect(plain.playback.choice.value).not.toBeNull()
        expect(plain.playback.isChoiceHeld.value).toBe(false)
    })

    it('runs a timed choice’s time only once the staging holding its buttons is over', async () => {
        const timed = TURN.map(line => line === '[choice: Action below, buttons stay]' ? '[choice: Action below 1s, buttons stay]' : line)
        const { playback, timers, picks, pick } = onTheMenu([...timed.slice(0, 4), '> Wait = Wait [timeout]', ...timed.slice(4)])

        pick('Strike')
        expect(playback.isChoiceHeld.value).toBe(true)
        await timers.pass(500)
        expect(playback.isChoiceHeld.value).toBe(false)
        expect(playback.choiceTime.value?.leftMs).toBe(1000)
        await timers.pass(999)
        expect(picks).toHaveLength(1)
        await timers.pass(1)
        expect(picks).toHaveLength(2)
    })
})

describe('going back', () => {
    it('brings the previous page back whole, and stops auto mode', async () => {
        const { playback, timers, pageText } = play(['Hello.', 'Next.'])

        playback.advance()
        playback.advance()
        playback.toggleAuto()
        await timers.pass(100)
        playback.goBack()
        expect(pageText()).toBe('Hello.')
        expect(playback.isTypingComplete.value).toBe(true)
        expect(playback.isAuto.value).toBe(false)
    })

    it('refuses where the story forbids it, unless the author testing it ignores the locks', () => {
        const story = ['[no going back]', 'Hello.', 'Next.']
        const locked = play(story)

        locked.playback.advance()
        locked.playback.advance()
        locked.playback.goBack()
        expect(locked.pageText()).toBe('Next.')
        expect(locked.refusals).toEqual(['locked'])
        expect(locked.playback.goBackTo(0)).toBe(false)

        const testing = play(story, { ignoresLocks: true })

        testing.playback.advance()
        testing.playback.advance()
        testing.playback.goBack()
        expect(testing.pageText()).toBe('Hello.')
    })
})

describe('errors', () => {
    it('shows an error in place of the story and hides the text', () => {
        const { playback } = play(['Hello.'])

        playback.act(() => {
            throw new RuntimeError('storyLoops')
        })
        expect(playback.errorMessage.value).toBe('The story stopped: it loops without showing any page or choice.')
        expect(playback.isOver.value).toBe(true)
        expect(playback.isHudShown.value).toBe(false)
        playback.clearError()
        expect(playback.isHudShown.value).toBe(true)
    })

    it('words a story that loops in French', () => {
        const { playback } = play(['Hello.'], { locale: 'fr' })

        playback.act(() => {
            throw new RuntimeError('storyLoops')
        })
        expect(playback.errorMessage.value).toBe('L’histoire s’est arrêtée\u00a0: elle tourne en boucle sans montrer de page ni de choix.')
    })

    it('words any other error as the story stopped, without its English message', () => {
        const { playback } = play(['Hello.'], { locale: 'fr' })

        playback.act(() => {
            throw new Error('No option 7 in the current choice')
        })
        expect(playback.errorMessage.value).toBe('L’histoire s’est arrêtée\u00a0: une erreur inattendue s’est produite.')
    })
})
