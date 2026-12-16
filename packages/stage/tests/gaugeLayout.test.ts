import type { ShownGauge } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { gaugeColor, gaugeCorners, gaugePercent } from '../src/player/gaugeLayout'

function gauge(counterId: string, fields: Partial<ShownGauge> = {}): ShownGauge {
    return { counterId, label: counterId, share: 1, numbers: null, place: 'top left', color: null, ...fields }
}

describe('the gauges', () => {
    it('keep their own colour, else go from green to gold to red as they empty', () => {
        expect(gaugeColor(gauge('mana', { color: 'blue', share: 0.1 }))).toBe('#6cb8ff')
        expect([0.6, 0.5, 0.3, 0.2, 0].map(share => gaugeColor(gauge('health', { share }))))
            .toEqual(['#5fd97a', '#f2c94c', '#f2c94c', '#ff6b6b', '#ff6b6b'])
    })

    it('tell how full they are in whole percent', () => {
        expect(gaugePercent(gauge('health', { share: 0.456 }))).toBe(46)
    })

    it('stand in the corners that show some, each told whether another corner on its side does too', () => {
        const corners = gaugeCorners([
            gauge('gold', { place: 'bottom right' }),
            gauge('health'),
            gauge('mana'),
            gauge('fear', { place: 'top right' }),
        ])

        expect(corners.map(corner => [corner.place, corner.gauges.map(shown => shown.counterId), corner.sharesSide])).toEqual([
            ['top left', ['health', 'mana'], false],
            ['top right', ['fear'], true],
            ['bottom right', ['gold'], true],
        ])
        expect(gaugeCorners([])).toEqual([])
    })
})
