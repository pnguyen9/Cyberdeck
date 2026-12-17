import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useColourField } from '../src/look/useColourField'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

function fieldOver(start = '#112233') {
    const colour = ref(start)
    const field = inScope(() => useColourField(colour))

    return { colour, field }
}

describe('a colour field', () => {
    it('takes a colour picked', () => {
        const { colour, field } = fieldOver()

        field.pick('#abcdef')
        expect(colour.value).toBe('#abcdef')
    })

    it('takes what is typed once it makes a colour, and keeps it apart until then', () => {
        const { colour, field } = fieldOver()

        field.type('#ab')
        expect(field.typed.value).toBe('#ab')
        expect(field.isValid.value).toBe(false)
        expect(colour.value).toBe('#112233')

        field.type('ABCDEF')
        expect(field.isValid.value).toBe(true)
        expect(colour.value).toBe('#abcdef')
    })

    it('shows the colour again when left with something else typed', () => {
        const { field } = fieldOver()

        field.type('#ab')
        field.leave()
        expect(field.typed.value).toBe('#112233')
        expect(field.isValid.value).toBe(true)
    })

    it('shows a colour changed from elsewhere', async () => {
        const { colour, field } = fieldOver()

        colour.value = '#445566'
        await nextTick()
        expect(field.typed.value).toBe('#445566')
    })
})
