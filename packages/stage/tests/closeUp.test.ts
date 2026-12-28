import { ref } from 'vue'
import type { ShownGauge } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { messagesIn } from '../src/i18n/messages'
import { gaugeRow } from '../src/player/gaugeLayout'
import type { PartyCard } from '../src/player/partyCards'
import { useCloseUp } from '../src/player/useCloseUp'
import { usePanels } from '../src/player/usePanels'

const messages = messagesIn('en').player

function gauge(counterId: string, fields: Partial<ShownGauge> = {}): ShownGauge {
    return { counterId, label: counterId, share: 1, numbers: null, place: 'top left', color: null, characterId: null, letter: null, onParty: false, ...fields }
}

function closeUpOver() {
    const gauges = ref([gauge('candle', { label: 'Candlelight', share: 0.5 }), gauge('health', { characterId: 'wren' })])
    const card = { characterId: 'wren', key: 'wren', name: 'Wren', gauges: [gaugeRow(gauge('health'), messages)] } as unknown as PartyCard
    const cards = ref([card])
    const panels = usePanels()

    return { gauges, cards, panels, closeUp: useCloseUp({ cards: () => cards.value, gauges: () => gauges.value, messages: () => messages, panels }) }
}

describe('the close-up of a block', () => {
    it('shows the card clicked with its bars, over the stage', () => {
        const { closeUp, panels } = closeUpOver()

        expect(closeUp.shown.value).toBeNull()
        closeUp.openCard('wren')
        expect(panels.openPanel.value).toBe('closeUp')
        expect([closeUp.shown.value?.name, closeUp.shown.value?.card?.key, closeUp.shown.value?.gauges.length]).toEqual(['Wren', 'wren', 1])
    })

    it('shows a corner\'s gauge by its label, as it stands now, in the place of the card before', () => {
        const { closeUp, gauges } = closeUpOver()

        closeUp.openCard('wren')
        closeUp.openGauge('candle')
        expect([closeUp.shown.value?.name, closeUp.shown.value?.card]).toEqual(['Candlelight', null])
        gauges.value = [gauge('candle', { label: 'Candlelight', share: 0.25 })]
        expect(closeUp.shown.value?.gauges[0]?.percent).toBe(25)
    })

    it('closes once its card or its gauge is gone', () => {
        const { closeUp, cards, gauges, panels } = closeUpOver()

        closeUp.openCard('wren')
        cards.value = []
        expect([closeUp.shown.value, panels.openPanel.value]).toEqual([null, 'none'])
        closeUp.openGauge('candle')
        gauges.value = []
        expect(closeUp.shown.value).toBeNull()
    })
})
