import type { ShownGauge } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { messagesIn } from '../src/i18n/messages'
import { gaugeColor, gaugeCorners, gaugePercent } from '../src/player/gaugeLayout'

function gauge(counterId: string, fields: Partial<ShownGauge> = {}): ShownGauge {
    return { counterId, label: counterId, share: 1, numbers: null, place: 'top left', color: null, characterId: null, letter: null, onParty: false, ...fields }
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
            gauge('experience', { onParty: true }),
        ], messagesIn('en').player)

        expect(corners.map(corner => [corner.place, corner.cornerClass, corner.gauges.map(shown => shown.counterId), corner.sharesSide])).toEqual([
            ['top left', 'top-left', ['health', 'mana'], false],
            ['top right', 'top-right', ['fear'], true],
            ['bottom right', 'bottom-right', ['gold'], true],
        ])
        expect(gaugeCorners([], messagesIn('en').player)).toEqual([])
    })

    it('come drawn: how full, in which colour, and told to screen readers in percent or by their numbers', () => {
        const rowsIn = (locale: 'en' | 'fr') => gaugeCorners([
            gauge('health', { share: 0.456 }),
            gauge('gold', { share: 0.3, numbers: { held: '3', maximum: '10' }, color: 'gold' }),
        ], messagesIn(locale).player)[0]?.gauges.map(row => [row.percent, row.barColor, row.valueText])

        expect(rowsIn('en')).toEqual([[46, '#f2c94c', '46%'], [30, '#f2c94c', '3 of 10']])
        expect(rowsIn('fr')?.map(row => row[2])).toEqual(['46\u00a0%', '3 sur 10'])
    })
})
