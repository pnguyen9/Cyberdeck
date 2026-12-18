import type { Locale } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useLanguagePicker } from '../../src/projects/useLanguagePicker'

afterEach(stopScopes)

/** A picker holding the code given, in the editor's language given, the codes it picks recorded. */
function pickerOver(code: string, editorLocale: Locale = 'en') {
    const model = ref(code)
    const locale = ref(editorLocale)
    const picked: string[] = []
    const picker = inScope(() => useLanguagePicker({
        code: () => model.value,
        locale: () => locale.value,
        pick: pickedCode => {
            picked.push(pickedCode)
            model.value = pickedCode
        },
    }))

    return { picker, model, locale, picked }
}

describe('the language picker', () => {
    it('shows the language taken, and offers every language named for the editor', () => {
        const { picker } = pickerOver('fr')

        expect(picker.typed.value).toBe('French — français (fr)')
        expect(picker.choices.value[0]).toEqual({ code: 'ab', label: 'Abkhazian (ab)' })
        expect(pickerOver('').picker.typed.value).toBe('')
    })

    it('takes a language as soon as the text names one, keeping the text typed', async () => {
        const { picker, picked } = pickerOver('fr')

        picker.typed.value = 'Germ'
        picker.takeTyped()
        expect(picked).toEqual([])

        picker.typed.value = 'de'
        picker.takeTyped()
        await nextTick()
        expect(picked).toEqual(['de'])
        expect(picker.typed.value).toBe('de')

        picker.takeTyped()
        expect(picked).toEqual(['de'])
    })

    it('shows the language taken in full on leaving, text naming none going back to it', () => {
        const { picker } = pickerOver('fr')

        picker.typed.value = 'nothing'
        picker.takeTyped()
        picker.settle()
        expect(picker.typed.value).toBe('French — français (fr)')
    })

    it('follows a code changed from outside and the editor\'s language, unless the text names the code already', async () => {
        const { picker, model, locale } = pickerOver('fr')

        model.value = 'de'
        await nextTick()
        expect(picker.typed.value).toBe('German — Deutsch (de)')

        locale.value = 'fr'
        await nextTick()
        expect(picker.typed.value).toBe('German — Deutsch (de)')

        picker.typed.value = 'Germ'
        locale.value = 'en'
        await nextTick()
        expect(picker.typed.value).toBe('German — Deutsch (de)')

        picker.typed.value = 'Germ'
        locale.value = 'fr'
        await nextTick()
        expect(picker.typed.value).toBe('allemand — Deutsch (de)')
        expect(picker.choices.value[0]?.label).toBe('abkhaze — Abkhazian (ab)')
    })
})
