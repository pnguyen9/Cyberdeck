import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { CODE_FIELD_LENGTH, type Decision, type PlayerStep } from '@cyberdeck/core'
import { useAskedCode } from '../src/player/useAskedCode'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

const VAULT_DOOR: Decision = {
    id: 'vault',
    name: 'Vault door',
    multiple: false,
    values: [{ id: 'right', name: 'right' }, { id: 'wrong', name: 'wrong' }],
    implicit: true,
}
const CODE_STEP: PlayerStep = {
    type: 'askCode',
    ask: { type: 'askCode', id: 'node', decisionId: 'vault', rightValueId: 'right', wrongValueId: 'wrong', answers: ['swordfish'] },
}

function codeQuestion() {
    const answers: string[] = []
    const step = shallowRef<PlayerStep>(CODE_STEP)
    const question = inScope(() => useAskedCode({
        step: () => step.value,
        decisions: () => [VAULT_DOOR],
        messages: () => ({ codeTooLong: ({ maximum }: { readonly maximum: number }) => `at most ${String(maximum)}` }),
        answer: typed => answers.push(typed),
    }))

    return { question, answers, step }
}

describe('the code asked', () => {
    it('is labelled with the name of its decision', () => {
        expect(codeQuestion().question.askedCode.value).toEqual({ name: 'Vault door' })
    })

    it('gives the code as typed, once something is typed, and empties the field', () => {
        const { question, answers } = codeQuestion()

        question.typedCode.value = '   '
        expect(question.isTypedCodeTaken.value).toBe(false)
        question.answerCode()
        expect(answers).toEqual([])
        question.typedCode.value = ' Sword Fish '
        expect(question.isTypedCodeTaken.value).toBe(true)
        question.answerCode()
        expect(answers).toEqual([' Sword Fish '])
        expect(question.typedCode.value).toBe('')
    })

    it('takes a code of 64 characters with spaces around it, counting characters as the import does, and says when it is longer', () => {
        const { question } = codeQuestion()

        question.typedCode.value = ` ${'🗝'.repeat(64)} `
        expect([question.isTypedCodeTaken.value, question.typedCodeNote.value]).toEqual([true, null])
        question.typedCode.value = 'x'.repeat(65)
        expect([question.isTypedCodeTaken.value, question.typedCodeNote.value]).toEqual([false, 'at most 64'])
        expect(CODE_FIELD_LENGTH).toBeGreaterThanOrEqual(` ${'🗝'.repeat(64)} `.length)
    })

    it('labels a code whose decision is unknown with a question mark', () => {
        const question = inScope(() => useAskedCode({
            step: () => CODE_STEP,
            decisions: () => [],
            messages: () => ({ codeTooLong: () => '' }),
            answer: () => undefined,
        }))

        expect(question.askedCode.value).toEqual({ name: '?' })
    })

    it('asks nothing on another step', () => {
        const { question, answers, step } = codeQuestion()

        step.value = { type: 'end', endingId: null }
        question.typedCode.value = 'swordfish'
        question.answerCode()
        expect(question.askedCode.value).toBe(null)
        expect(answers).toEqual([])
    })
})
