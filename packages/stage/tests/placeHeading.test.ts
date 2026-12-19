import { afterEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { usePlaceHeading } from '../src/player/usePlaceHeading'
import { inScope, stopScopes } from './effectScopes'

function pageStep(id: string): PlayerStep {
    return { type: 'page', page: { id, text: id } } as PlayerStep
}

afterEach(stopScopes)

describe('the place heading the text box', () => {
    it('is the one the text named, else the walk\'s, told to screen readers at the stop where it changed', () => {
        const step = shallowRef(pageStep('first'))
        const stagePlace = shallowRef<string | null>(null)
        const walkPlace = shallowRef<string | null>(null)
        const place = inScope(() => usePlaceHeading({
            step: () => step.value,
            stagePlace: () => stagePlace.value,
            walkPlace: () => walkPlace.value,
            messages: () => messagesIn('en').player,
        }))

        expect([place.heading.value, place.news.value]).toEqual([null, ''])
        stagePlace.value = 'School rooftop'
        step.value = pageStep('second')
        expect([place.heading.value, place.news.value]).toEqual(['School rooftop', 'Place: School rooftop.'])
        step.value = pageStep('third')
        expect([place.heading.value, place.news.value]).toEqual(['School rooftop', ''])
        walkPlace.value = 'The wax hoard'
        step.value = pageStep('fourth')
        expect([place.heading.value, place.news.value]).toEqual(['The wax hoard', 'Place: The wax hoard.'])
    })
})
