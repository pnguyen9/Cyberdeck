import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { messagesIn } from '../../src/i18n/messages'
import { useLibraryStatus } from '../../src/library/useLibraryStatus'
import { errorText } from './libraryHarness'

/** The library's status line in a language the test switches. */
function statusIn() {
    const language = ref<'en' | 'fr'>('en')
    const status = useLibraryStatus({
        messages: () => messagesIn(language.value).library,
        pinMessages: () => messagesIn(language.value).pin,
        locale: () => language.value,
        describeError: errorText,
    })

    return { status, language }
}

describe('the library\'s status line', () => {
    it('says what went well by its code, in the language shown', () => {
        const { status, language } = statusIn()

        expect(status.statusText.value).toBeNull()
        const game = { name: 'The Letter', inLanguages: { fr: { name: 'La Lettre' } } }

        status.tell({ kind: 'removed', game })
        expect(status.status.value).toEqual({ kind: 'removed', game })
        expect(status.statusText.value).toBe(messagesIn('en').library.removed({ gameName: 'The Letter' }))
        language.value = 'fr'
        expect(status.statusText.value).toBe(messagesIn('fr').library.removed({ gameName: 'La Lettre' }))
        status.tell(null)
        expect(status.statusText.value).toBeNull()
    })

    it('says what went wrong beside what went well, until both are cleared', () => {
        const { status } = statusIn()

        status.tell({ kind: 'erasedAll', withSaves: true })
        status.fail({ kind: 'failed', error: new Error('storage blocked') })
        expect(status.statusText.value).toBe(messagesIn('en').library.erasedWithSaves)
        expect(status.problemText.value).toBe('storage blocked')
        status.clear()
        expect([status.status.value, status.problem.value]).toEqual([null, null])
    })

    it('tells what the PIN dialog did in place of anything said, and nothing when it did nothing', () => {
        const { status } = statusIn()
        const outcome = { kind: 'pinRemoved', profileName: 'Sam' } as const

        status.fail({ kind: 'notASave', fileName: 'notes.json' })
        status.tellPin(outcome)
        expect(status.status.value).toEqual({ kind: 'pin', outcome })
        expect(status.statusText.value).toBe('Sam’s PIN was removed.')
        expect(status.problem.value).toBeNull()
        status.tellPin(null)
        expect(status.status.value).toBeNull()
    })
})
