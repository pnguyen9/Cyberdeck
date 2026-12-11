import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import type { Counter, PlayerStep } from '@cyberdeck/core'
import { playerMessages } from '../src/i18n/playerMessages'
import { defaultPlayerSettings, type PlayerSettings } from '../src/settings/playerSettings'
import { useAskedName } from '../src/player/useAskedName'
import { useAskedNumber } from '../src/player/useAskedNumber'
import { useMenuFolding } from '../src/player/useMenuFolding'
import { useNewGameQuestion } from '../src/player/useNewGameQuestion'
import { NOTICE_MILLISECONDS, useNotice } from '../src/player/useNotice'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'

afterEach(stopScopes)

const END: PlayerStep = { type: 'end', endingId: null }

function pageStep(id: string): PlayerStep {
    return { type: 'page', page: { id } } as PlayerStep
}

describe('menu folding', () => {
    function menu(menuButtons: PlayerSettings['menuButtons']) {
        const settings = ref<PlayerSettings>({ ...defaultPlayerSettings(null), menuButtons, menuFolded: false })
        const step = shallowRef<PlayerStep>(pageStep('first'))
        const running = { isAuto: ref(false), isSkipping: ref(false), isReachedByItself: false }
        const given: string[] = []
        const folding = inScope(() => useMenuFolding({
            settings,
            step: () => step.value,
            isReachedByItself: () => running.isReachedByItself,
            isAuto: () => running.isAuto.value,
            isSkipping: () => running.isSkipping.value,
            toggleAuto: () => given.push('toggleAuto'),
            takeOverFromAuto: () => given.push('takeOverFromAuto'),
        }))

        return { folding, settings, step, running, given }
    }

    it('never folds buttons always shown', () => {
        const { folding } = menu('always')

        folding.toggleMenu()
        expect(folding.isMenuFolded.value).toBe(false)
    })

    it('folds by hand, keeping the choice in the settings', () => {
        const { folding, settings } = menu('byHand')

        expect(folding.isMenuFolded.value).toBe(false)
        folding.toggleMenu()
        expect(settings.value.menuFolded).toBe(true)
        expect(folding.isMenuFolded.value).toBe(true)
    })

    it('unfolds buttons shown when needed for one use', () => {
        const { folding, given } = menu('whenNeeded')

        expect(folding.isMenuFolded.value).toBe(true)
        folding.toggleMenu()
        expect(folding.isMenuFolded.value).toBe(false)
        let isDone = false

        folding.fromMenu(() => {
            isDone = true
        })
        expect(isDone).toBe(true)
        expect(given).toEqual(['takeOverFromAuto'])
        expect(folding.isMenuFolded.value).toBe(true)
    })

    it('folds again after Auto, which does not take over from auto mode', () => {
        const { folding, given } = menu('whenNeeded')

        folding.toggleMenu()
        folding.autoFromMenu()
        expect(given).toEqual(['toggleAuto'])
        expect(folding.isMenuFolded.value).toBe(true)
    })

    it('folds again when the player moves the story, not when auto mode or skipping does', async () => {
        const { folding, step, running } = menu('whenNeeded')

        folding.toggleMenu()
        running.isReachedByItself = true
        step.value = pageStep('second')
        await nextTick()
        expect(folding.isMenuFolded.value).toBe(false)
        running.isReachedByItself = false
        step.value = pageStep('third')
        await nextTick()
        expect(folding.isMenuFolded.value).toBe(true)
    })

    it('tells what moves the story on by itself', () => {
        const { folding, running } = menu('always')

        expect(folding.running.value).toBe(null)
        running.isSkipping.value = true
        expect(folding.running.value).toBe('skip')
        running.isAuto.value = true
        expect(folding.running.value).toBe('auto')
    })
})

describe('the name asked', () => {
    it('finds the name the step asks for, and gives the name typed, emptying the field', () => {
        const answers: string[] = []
        const step = shallowRef<PlayerStep>({ type: 'ask', ask: { type: 'ask', id: 'node', askedNameId: 'hero' } })
        const question = inScope(() => useAskedName({
            step: () => step.value,
            askedNames: () => [{ id: 'hero', name: 'Hero', defaultName: 'Alex' }],
            answer: typed => answers.push(typed),
        }))

        expect(question.asked.value?.defaultName).toBe('Alex')
        question.typedName.value = 'Sam'
        question.answer()
        expect(answers).toEqual(['Sam'])
        expect(question.typedName.value).toBe('')
        step.value = END
        expect(question.asked.value).toBe(null)
    })
})

describe('the number asked', () => {
    const MONEY: Counter = { id: 'money', name: 'Money', initial: 0, decimals: 2 }

    function numberQuestion(minimum: number | null, maximum: number | null) {
        const answers: (number | null)[] = []
        const step = shallowRef<PlayerStep>({
            type: 'askNumber',
            ask: { type: 'askNumber', id: 'node', counterId: 'money', defaultAmount: 1000, minimum: null, maximum: null },
            minimum,
            maximum,
            proposed: 1000,
        })
        const question = inScope(() => useAskedNumber({
            step: () => step.value,
            counters: () => [MONEY],
            locale: () => 'en',
            messages: () => playerMessages.en,
            answer: units => answers.push(units),
        }))

        return { question, answers, step }
    }

    it('shows the counter, its bounds and the number proposed as the game writes them', () => {
        const { question } = numberQuestion(100, 50000)

        expect(question.askedNumber.value).toEqual({ counter: MONEY, minimum: '1.00', maximum: '500.00', proposed: '10.00' })
        expect(question.boundsNote.value).toBe('From 1.00 to 500.00')
        expect(numberQuestion(100, null).question.boundsNote.value).toBe('At least 1.00')
        expect(numberQuestion(null, 500).question.boundsNote.value).toBe('At most 5.00')
        expect(numberQuestion(null, null).question.boundsNote.value).toBe('')
    })

    it('reads the number as it is typed, and says why one cannot be taken', () => {
        const { question } = numberQuestion(100, 50000)
        const noteFor = (typed: string) => {
            question.typedNumber.value = typed
            return { note: question.typedNumberNote.value, isTaken: question.isTypedNumberTaken.value }
        }

        expect(noteFor('')).toEqual({ note: '10.00 if you type nothing', isTaken: true })
        expect(noteFor('12,5')).toEqual({ note: 'Read as 12.50', isTaken: true })
        expect(noteFor('twelve')).toEqual({ note: 'Digits only, with a comma or a point for decimals', isTaken: false })
        expect(noteFor('1.234')).toEqual({ note: 'At most 2 decimals', isTaken: false })
        expect(noteFor('0.5')).toEqual({ note: 'At least 1.00', isTaken: false })
        expect(noteFor('600')).toEqual({ note: 'At most 500.00', isTaken: false })
    })

    it('gives the number typed in the counter\'s units, nothing typed the number proposed, and nothing refused', () => {
        const { question, answers } = numberQuestion(100, 50000)

        question.typedNumber.value = '600'
        question.answerNumber()
        expect(question.typedNumber.value).toBe('600')
        question.typedNumber.value = '12.5'
        question.answerNumber()
        expect(question.typedNumber.value).toBe('')
        question.answerNumber()
        expect(answers).toEqual([1250, null])
    })

    it('asks nothing on another step', () => {
        const { question, step } = numberQuestion(null, null)

        step.value = END
        expect(question.askedNumber.value).toBe(null)
        expect(question.typedNumberNote.value).toBe('')
        expect(question.isTypedNumberTaken.value).toBe(false)
    })
})

describe('the new game question', () => {
    function newGame(endingId: string | null, isMissingChapters = false) {
        const step = shallowRef<PlayerStep>({ type: 'end', endingId })
        const given: string[] = []
        let finishWrites: () => void = () => undefined
        const writes = new Promise<void>(resolve => {
            finishWrites = resolve
        })
        const leaving = { isLeaving: false }
        const question = inScope(() => useNewGameQuestion({
            step: () => step.value,
            isMissingChapters: () => isMissingChapters,
            pendingWrites: () => writes,
            isLeaving: () => leaving.isLeaving,
            startNewGame: () => given.push('startNewGame'),
            focusQuestion: () => given.push('focusQuestion'),
            focusAsker: () => given.push('focusAsker'),
        }))

        return { question, given, step, finishWrites, leaving }
    }

    it('asks first, focusing the question, then starts once the writing is done', async () => {
        const { question, given, finishWrites } = newGame('ending')

        await question.startNewGame()
        expect(question.isConfirmingNewGame.value).toBe(true)
        expect(given).toEqual(['focusQuestion'])
        const starting = question.startNewGame()

        expect(question.isConfirmingNewGame.value).toBe(false)
        await nextTick()
        expect(given).toEqual(['focusQuestion'])
        finishWrites()
        await starting
        expect(given).toEqual(['focusQuestion', 'startNewGame'])
    })

    it('starts one game for a second yes, and none once the player is closing', async () => {
        const { question, given, finishWrites, leaving } = newGame('ending')

        await question.startNewGame()
        const starting = question.startNewGame()

        await question.startNewGame()
        const second = question.startNewGame()

        leaving.isLeaving = true
        finishWrites()
        await Promise.all([starting, second])
        expect(given).toEqual(['focusQuestion', 'focusQuestion'])
    })

    it('gives the focus back to the button that asked when cancelled', async () => {
        const { question, given } = newGame('ending')

        await question.startNewGame()
        await question.cancelNewGame()
        expect(question.isConfirmingNewGame.value).toBe(false)
        expect(given).toEqual(['focusQuestion', 'focusAsker'])
    })

    it('stops asking when the story moves', async () => {
        const { question, step } = newGame('ending')

        await question.startNewGame()
        step.value = pageStep('back')
        await nextTick()
        expect(question.isConfirmingNewGame.value).toBe(false)
    })

    it('tells an end to be continued: no ending, in a game missing chapters', () => {
        expect(newGame(null, true).question.isToBeContinued.value).toBe(true)
        expect(newGame(null, false).question.isToBeContinued.value).toBe(false)
        expect(newGame('ending', true).question.isToBeContinued.value).toBe(false)
    })
})

describe('notices', () => {
    it('shows a message for a while, a new one starting the time again', async () => {
        const timers = createFakeTimers()
        const notice = inScope(() => useNotice(timers.scheduler))

        notice.show('Saved.')
        await timers.pass(NOTICE_MILLISECONDS - 1)
        expect(notice.message.value).toBe('Saved.')
        notice.show('Loaded.')
        await timers.pass(NOTICE_MILLISECONDS - 1)
        expect(notice.message.value).toBe('Loaded.')
        await timers.pass(1)
        expect(notice.message.value).toBe(null)
    })

    it('calls its timer off when the player closes', () => {
        const timers = createFakeTimers()
        const notice = inScope(() => useNotice(timers.scheduler))

        notice.show('Saved.')
        expect(timers.waitingCount()).toBe(1)
        stopScopes()
        expect(timers.waitingCount()).toBe(0)
    })
})
