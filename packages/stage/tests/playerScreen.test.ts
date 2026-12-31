import { afterEach, describe, expect, it } from 'vitest'
import { computed, ref, shallowRef } from 'vue'
import { createStageCatalog, StoryRuntime, type PlayableStory } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { usePlayerScreen } from '../src/player/usePlayerScreen'
import { inScope, stopScopes } from './effectScopes'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)

const STORY = [
    '[style: name plate = bold]',
    '— Marie: Hello.',
    'Quiet.',
    '[choice: Door]',
    '> Left = Left',
    '> Right = Right',
    '[ending: Gone]',
]

/** The screen over a story, with what the playback shows following the runtime as each move is made, in English unless told `isFrench`. */
function screenOver(lines: string[] = STORY, options: { isMissingChapters?: boolean; isFrench?: boolean } = {}) {
    const story: PlayableStory = storyFromText(lines)
    const runtime = new StoryRuntime(story)
    const snapshot = shallowRef(runtime.snapshot)
    const page = computed(() => snapshot.value.step.type === 'page' ? snapshot.value.step.page : null)
    const lock = ref<'gameMode' | 'noGoingBack' | null>(null)
    const errorMessage = ref<string | null>(null)
    const isVideoPlaying = ref(false)
    const endingIdsReached = ref<string[]>([])
    const screen = inScope(() => usePlayerScreen({
        story: () => story,
        catalog: createStageCatalog(story),
        runtime,
        playback: {
            snapshot,
            screenful: computed(() => page.value === null ? [] : [page.value]),
            page,
            errorMessage,
            lock: computed(() => lock.value),
        },
        isVideoPlaying: () => isVideoPlaying.value,
        askedLabel: () => null,
        walkDescription: () => 'Facing north.',
        streetDescription: () => 'The well: building 2 of 3.',
        placeNews: () => '',
        isMissingChapters: () => options.isMissingChapters ?? false,
        endingIdsReached: () => endingIdsReached.value,
        messages: () => messagesIn(options.isFrench === true ? 'fr' : 'en'),
    }))

    /** Runs a runtime action and shows where it leads, as the playback does. */
    function move(action: () => void) {
        action()
        snapshot.value = runtime.snapshot
    }
    move(() => runtime.start(0))
    return { screen, story, runtime, move, lock, errorMessage, isVideoPlaying, endingIdsReached }
}

describe('the player\'s screen', () => {
    it('announces a page with its speaker, a choice\'s options, and nothing while a video plays', () => {
        const { screen, runtime, move, isVideoPlaying } = screenOver()

        expect(screen.speakerName.value).toBe('Marie')
        expect(screen.announcement.value).toBe('Marie: Hello.')
        isVideoPlaying.value = true
        expect(screen.announcement.value).toBe('')
        isVideoPlaying.value = false
        move(() => runtime.next())
        expect(screen.speakerName.value).toBeNull()
        expect(screen.announcement.value).toBe('Quiet.')
        move(() => runtime.next())
        expect(screen.announcement.value).toBe('Left / Right')
    })

    it('announces a speaker of a story in French as French writes it, its locks said in French too', () => {
        const { screen, lock } = screenOver(STORY, { isFrench: true })

        expect(screen.announcement.value).toBe('Marie\u00a0: Hello.')
        lock.value = 'gameMode'
        expect(screen.lockedNote.value).toBe(messagesIn('fr').player.gameModeLocked)
    })

    it('names the ending reached, and counts the endings this profile has seen', () => {
        const { screen, story, runtime, move, endingIdsReached, errorMessage } = screenOver()

        move(() => runtime.next())
        move(() => runtime.next())
        const optionId = runtime.snapshot.step.type === 'choice' ? runtime.snapshot.step.choice.options[0]?.id ?? '' : ''

        move(() => runtime.choose(optionId))
        expect(screen.endingName.value).toBe('Gone')
        expect(screen.announcement.value).toBe('Gone')
        expect(screen.endingsReached.value).toEqual({ reached: 0, counted: 1 })
        endingIdsReached.value = story.project.endings.map(ending => ending.id)
        expect(screen.endingsReached.value).toEqual({ reached: 1, counted: 1 })
        errorMessage.value = 'Broken.'
        expect(screen.announcement.value).toBe('Broken.')
    })

    it('ends a game missing chapters with the words that it goes on', () => {
        expect(screenOver(['Hello.']).screen.endWords.value).toBe('The end.')
        expect(screenOver(['Hello.'], { isMissingChapters: true }).screen.endWords.value).toBe('To be continued…')
    })

    it('tells why going back, saving and loading are locked', () => {
        const { screen, lock } = screenOver()

        expect(screen.lockedNote.value).toBeNull()
        lock.value = 'gameMode'
        expect(screen.lockedNote.value).toBe(messagesIn('en').player.gameModeLocked)
        lock.value = 'noGoingBack'
        expect(screen.lockedNote.value).toBe(messagesIn('en').player.storyLocked)
    })

    it('draws the speaker\'s plate in the style `name plate` and their own class', () => {
        const { screen, runtime, move } = screenOver()

        expect(screen.pagePlate.value).toEqual({
            classes: ['style-bold', 'author-name-plate', 'author-marie'],
            color: null,
        })
        expect(screen.boxClasses.value).toEqual(['author-text-box'])
        expect(screen.fullScreenPages.value).toBeNull()
        move(() => runtime.next())
        expect(screen.pagePlate.value).toEqual({ classes: [], color: null })
    })

    it('names a speaker as the language played reads them, their plate keeping the class of the name the tags write', () => {
        const { screen } = screenOver(['[character: Marie as Mary]', ...STORY])

        expect(screen.speakerName.value).toBe('Mary')
        expect(screen.pagePlate.value.classes).toEqual(['style-bold', 'author-name-plate', 'author-marie'])
    })

    it('lists the pages and the options picked before the stop shown, for the log', () => {
        const { screen, runtime, move } = screenOver()

        move(() => runtime.next())
        move(() => runtime.next())
        expect(screen.logLines()).toEqual([
            { stopIndex: 0, speaker: 'Marie', text: 'Hello.', styles: [], isChoice: false },
            { stopIndex: 1, speaker: null, text: 'Quiet.', styles: [], isChoice: false },
        ])
    })

    it('logs that a code was entered, right or wrong, without what was typed', () => {
        const lines = ['[ask code: Vault door = swordfish]', 'Done.', '[ask code: Vault door = swordfish]', 'Again.']
        const { screen, runtime, move } = screenOver(lines)
        const french = screenOver(lines, { isFrench: true })

        move(() => runtime.answerCode('Sword Fish'))
        move(() => runtime.next())
        move(() => runtime.answerCode('salmon'))
        expect(screen.logLines().map(line => [line.text, line.isChoice])).toEqual([
            ['Vault door: right answer', true],
            ['Done.', false],
            ['Vault door: wrong answer', true],
        ])
        french.move(() => french.runtime.answerCode('swordfish'))
        expect(french.screen.logLines()[0]?.text).toBe('Vault door\u00a0: bonne réponse')
    })
})

describe('the page the text box keeps under a question', () => {
    it('keeps the page before a code asked in the text box, with its speaker, while the player types the answer', () => {
        const lines = ['— Marie: What has keys, but opens no lock?', '[ask code: Keys riddle = piano]', 'Indeed.']
        const { screen, runtime, move } = screenOver(lines)

        expect(screen.keptPage.value).toBeNull()
        move(() => runtime.next())
        expect(screen.keptPage.value?.text).toBe('What has keys, but opens no lock?')
        expect(screen.speakerName.value).toBe('Marie')
        move(() => runtime.answerCode('piano'))
        expect(screen.keptPage.value).toBeNull()
        expect(screen.speakerName.value).toBeNull()
    })

    it('keeps no page of a long line said during a walk before a code its menu asks, though the log tells it', () => {
        const line = 'Someone has scratched a long tally into the wall. '.repeat(12).trim()
        const { screen, runtime, move } = screenOver([
            '[dungeon: Hall]', '# # # #', '# S L #', '# # # #', '[end]', `[at L: "${line}"]`,
            '# Down', '[walk: Hall from S facing east, menu Vault]', '# Scene: Vault', '[ask code: Door = 1234]', 'Open.',
        ])

        move(() => runtime.walk('forward'))
        expect(runtime.snapshot.step.type).toBe('page')

        while (runtime.snapshot.step.type === 'page') {
            move(() => runtime.next())
        }
        move(() => runtime.openWalkMenu())
        expect(runtime.snapshot.step.type).toBe('askCode')
        expect(screen.keptPage.value).toBeNull()
        expect(screen.logLines().map(entry => entry.text).join(' ')).toContain(line)
    })

    it('at a choice on cards, keeps the page asking it in the text box, past options backing out, else names the move picked before', () => {
        const lines = [
            '[party: Wren, Bryn]',
            '[loop]',
            '[choice: Move below]',
            '> Wren strikes = Strike',
            '> Rest = Rest',
            '[if: Move is Rest]',
            '[break]',
            '[end]',
            '[choice: Aim on party]',
            '> Other move = Back [cancel]',
            '[end]',
            'Pick whose gear to change.',
            '[choice: Outfit on party]',
            '> Back to camp = Back [cancel]',
            'Done.',
        ]
        const { screen, runtime, move } = screenOver(lines)
        const pick = (text: string) => move(() => {
            const { step } = runtime.snapshot

            runtime.choose(step.type === 'choice' ? step.choice.options.find(option => option.text === text)?.id ?? '' : '')
        })

        expect([screen.keptPage.value, screen.cardMove.value]).toEqual([null, null])
        pick('Wren strikes')
        expect([screen.keptPage.value, screen.cardMove.value]).toEqual([null, 'Wren strikes'])
        pick('Other move')
        expect(screen.cardMove.value).toBeNull()
        pick('Rest')
        move(() => runtime.next())
        expect([screen.keptPage.value?.text, screen.cardMove.value]).toEqual(['Pick whose gear to change.', null])
    })

    it('at a choice on cards after another, keeps the page asking them, never naming the card picked as the move', () => {
        const lines = [
            '[party: Wren, Bryn]',
            'Pick who leads, then who guards.',
            '[choice: Leader on party]',
            '> Nobody = Back [cancel]',
            '[choice: Guard on party]',
            '> Nobody = Back [cancel]',
            'Done.',
        ]
        const { screen, runtime, move } = screenOver(lines)

        move(() => runtime.next())
        move(() => {
            const { step } = runtime.snapshot

            runtime.choose(step.type === 'choice' ? step.choice.options.find(option => option.text === 'Wren')?.id ?? '' : '')
        })
        expect(runtime.snapshot.step.type === 'choice' ? runtime.snapshot.step.choice.options.map(option => option.text) : []).toContain('Bryn')
        expect([screen.keptPage.value?.text, screen.cardMove.value]).toEqual(['Pick who leads, then who guards.', null])
    })

    it('keeps no page in the text box for a code asked first, nor in full-screen text, whose pages stay shown', () => {
        expect(screenOver(['[ask code: Vault door = swordfish]', 'Done.']).screen.keptPage.value).toBeNull()
        const full = screenOver(['[text: full]', 'What has keys?', '[ask code: Keys riddle = piano]'])

        full.move(() => full.runtime.next())
        expect(full.runtime.snapshot.step.type).toBe('askCode')
        expect(full.screen.keptPage.value).toBeNull()
    })
})
