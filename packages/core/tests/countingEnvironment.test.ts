import { describe, expect, it } from 'vitest'
import { countingEnvironment } from '../src/index'

describe('a counting environment', () => {
    it('counts identifiers after its prefix and gives one date throughout', () => {
        const environment = countingEnvironment({ date: '2026-10-26T12:00:00.000Z', idPrefix: 'game' })

        expect([environment.createId(), environment.createId()]).toEqual(['game-1', 'game-2'])
        expect([environment.now(), environment.now()]).toEqual(['2026-10-26T12:00:00.000Z', '2026-10-26T12:00:00.000Z'])
    })

    it('starts again from one in each environment', () => {
        countingEnvironment().createId()
        expect(countingEnvironment().createId()).toBe('id-1')
    })
})
