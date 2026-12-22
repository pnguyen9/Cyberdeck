import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { CODE_FIELD_LENGTH, MAXIMUM_ASKED_NAME_LENGTH, type Counter, type Decision, type PlayerStep, type StoredAskCode } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { useAskedQuestion, type AskedField } from '../src/player/useAskedQuestion'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

const END: PlayerStep = { type: 'end', endingId: null }
const MONEY: Counter = { id: 'money', name: 'Money', initial: 0, decimals: 2 }
const VAULT_DOOR: Decision = {
    id: 'vault',
    name: 'Vault door',
    multiple: false,
    values: [{ id: 'right', name: 'right' }, { id: 'wrong', name: 'wrong' }],
    implicit: true,
}
const NAME_STEP: PlayerStep = { type: 'ask', ask: { type: 'ask', id: 'node', askedNameId: 'hero' } }
const CODE_STEP_ASK: StoredAskCode = { type: 'askCode', id: 'node', decisionId: 'vault', rightValueId: 'right', wrongValueId: 'wrong', answers: ['swordfish'] }
const CODE_STEP: PlayerStep = {
    type: 'askCode',
    ask: CODE_STEP_ASK,
}

function numberStep(minimum: number | null, maximum: number | null): PlayerStep {
    return {
        type: 'askNumber',
        ask: { type: 'askNumber', id: 'node', counterId: 'money', defaultAmount: 1000, minimum: null, maximum: null },
        minimum,
        maximum,
        proposed: 1000,
    }
}

/** The question a step asks, over a story knowing the hero, the money and the vault door, and what it gives the story. */
function questionOn(firstStep: PlayerStep, decisions: readonly Decision[] = [VAULT_DOOR]) {
    const answers: (string | number | null)[] = []
    const step = shallowRef<PlayerStep>(firstStep)
    const question = inScope(() => useAskedQuestion({
        step: () => step.value,
        askedNames: () => [{ id: 'hero', name: 'Hero', defaultName: 'Alex' }],
        counters: () => [MONEY],
        decisions: () => decisions,
        locale: () => 'en',
        messages: () => messagesIn('en').player,
        answers: {
            name: typed => answers.push(`name ${typed}`),
            number: units => answers.push(units),
            code: typed => answers.push(`code ${typed}`),
        },
    }))
    const field = (): AskedField => {
        const asked = question.askedField.value

        if (asked === null) {
            throw new Error('Nothing is asked')
        }
        return asked
    }

    return { question, field, answers, step }
}

describe('the question asked', () => {
    it('names what each kind asks, and nothing on another step', () => {
        const { question, step } = questionOn(NAME_STEP)
        const labels = [NAME_STEP, numberStep(null, null), CODE_STEP, END].map(asking => {
            step.value = asking
            return [question.askedField.value?.fieldId ?? null, question.askedLabel()]
        })

        expect(labels).toEqual([['asked-name', 'Hero'], ['asked-number', 'Money'], ['asked-code', 'Vault door'], [null, null]])
    })

    it('names a code or a number by the name its tag gives the field, in the text\'s language, when it gives one', () => {
        const codeStep: PlayerStep = { type: 'askCode', ask: { ...CODE_STEP_ASK, shownAs: 'Énigme' } }
        const { question, step } = questionOn(codeStep)
        const codeLabel = question.askedLabel()
        const asksNumber = numberStep(null, null)

        step.value = asksNumber.type === 'askNumber' ? { ...asksNumber, ask: { ...asksNumber.ask, shownAs: 'Mise' } } : asksNumber

        expect([codeLabel, question.askedLabel()]).toEqual(['Énigme', 'Mise'])
    })
})

describe('the name asked', () => {
    it('finds the name the step asks for, and gives the name typed, emptying the field', () => {
        const { field, answers, step, question } = questionOn(NAME_STEP)

        expect(field()).toMatchObject({ fieldId: 'asked-name', placeholder: 'Alex', maxlength: MAXIMUM_ASKED_NAME_LENGTH, isVerbatim: false, isTaken: true })
        field().typed.value = 'Sam'
        field().answer()
        expect(answers).toEqual(['name Sam'])
        expect(field().typed.value).toBe('')
        step.value = END
        expect(question.askedField.value).toBe(null)
    })
})

describe('the number asked', () => {
    it('shows the counter, its bounds and the number proposed as the game writes them', () => {
        const boundsOf = (minimum: number | null, maximum: number | null) => questionOn(numberStep(minimum, maximum)).field().bounds

        expect(questionOn(numberStep(100, 50000)).field()).toMatchObject({
            fieldId: 'asked-number',
            label: 'Money',
            placeholder: '10.00',
            inputmode: 'decimal',
            bounds: 'From 1.00 to 500.00',
        })
        expect(boundsOf(100, null)).toBe('At least 1.00')
        expect(boundsOf(null, 500)).toBe('At most 5.00')
        expect(boundsOf(null, null)).toBe('')
    })

    it('reads the number as it is typed, and says why one cannot be taken', () => {
        const { field } = questionOn(numberStep(100, 50000))
        const noteFor = (typed: string) => {
            field().typed.value = typed
            return { note: field().note, isTaken: field().isTaken }
        }

        expect(noteFor('')).toEqual({ note: '10.00 if you type nothing', isTaken: true })
        expect(noteFor('12,5')).toEqual({ note: 'Read as 12.50', isTaken: true })
        expect(noteFor('twelve')).toEqual({ note: 'Digits only, with a comma or a point for decimals', isTaken: false })
        expect(noteFor('1.234')).toEqual({ note: 'At most 2 decimals', isTaken: false })
        expect(noteFor('0.5')).toEqual({ note: 'At least 1.00', isTaken: false })
        expect(noteFor('600')).toEqual({ note: 'At most 500.00', isTaken: false })
    })

    it('gives the number typed in the counter\'s units, nothing typed the number proposed, and nothing refused', () => {
        const { field, answers } = questionOn(numberStep(100, 50000))

        field().typed.value = '600'
        field().answer()
        expect(field().typed.value).toBe('600')
        field().typed.value = '12.5'
        field().answer()
        expect(field().typed.value).toBe('')
        field().answer()
        expect(answers).toEqual([1250, null])
    })
})

describe('the code asked', () => {
    it('is labelled with the name of its decision, in a field that keeps the code as typed', () => {
        expect(questionOn(CODE_STEP).field()).toMatchObject({
            fieldId: 'asked-code',
            label: 'Vault door',
            placeholder: 'Type your answer',
            maxlength: CODE_FIELD_LENGTH,
            isVerbatim: true,
            note: null,
        })
    })

    it('gives the code as typed, once something is typed, and empties the field', () => {
        const { field, answers } = questionOn(CODE_STEP)

        field().typed.value = '   '
        expect(field().isTaken).toBe(false)
        field().answer()
        expect(answers).toEqual([])
        field().typed.value = ' Sword Fish '
        expect(field().isTaken).toBe(true)
        field().answer()
        expect(answers).toEqual(['code  Sword Fish '])
        expect(field().typed.value).toBe('')
    })

    it('takes a code of 64 characters with spaces around it, counting characters as the import does, and says when it is longer', () => {
        const { field } = questionOn(CODE_STEP)

        field().typed.value = ` ${'🗝'.repeat(64)} `
        expect([field().isTaken, field().note]).toEqual([true, null])
        field().typed.value = 'x'.repeat(65)
        expect([field().isTaken, field().note]).toEqual([false, messagesIn('en').player.codeTooLong({ maximum: 64 })])
        expect(CODE_FIELD_LENGTH).toBeGreaterThanOrEqual(` ${'🗝'.repeat(64)} `.length)
    })

    it('labels a code whose decision is unknown with a question mark', () => {
        expect(questionOn(CODE_STEP, []).question.askedLabel()).toBe('?')
    })

    it('gives nothing on another step', () => {
        const { field, question, answers, step } = questionOn(CODE_STEP)
        const { answer, typed } = field()

        step.value = END
        typed.value = 'swordfish'
        answer()
        expect(question.askedField.value).toBe(null)
        expect(answers).toEqual([])
    })
})
