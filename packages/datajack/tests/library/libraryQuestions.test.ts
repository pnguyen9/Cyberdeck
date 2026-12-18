import { describe, expect, it } from 'vitest'
import { useLibraryQuestions } from '../../src/library/useLibraryQuestions'

describe('the library\'s questions', () => {
    it('asks one question about one game at a time, until it is cancelled', () => {
        const questions = useLibraryQuestions()

        expect(questions.questionFor('letter')).toBeNull()
        questions.ask('letter', 'remove')
        expect(questions.confirming.value).toEqual({ gameId: 'letter', action: 'remove' })
        expect([questions.questionFor('letter'), questions.questionFor('harbour')]).toEqual(['remove', null])
        questions.ask('harbour', 'erase')
        expect([questions.questionFor('letter'), questions.questionFor('harbour')]).toEqual([null, 'erase'])
        questions.cancelQuestion()
        expect(questions.confirming.value).toBeNull()
    })

    it('asks what to erase of what Datajack keeps, apart from the games\' questions', () => {
        const questions = useLibraryQuestions()

        questions.ask('letter', 'restart')
        questions.askEraseAll(true)
        expect(questions.isConfirmingErase.value).toBe(true)
        expect(questions.questionFor('letter')).toBe('restart')
        questions.askEraseAll(false)
        expect(questions.isConfirmingErase.value).toBe(false)
    })
})
