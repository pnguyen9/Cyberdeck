import { computed, shallowRef, watch, type ComputedRef } from 'vue'
import type { ShownGauge } from '@cyberdeck/core'
import { gaugeRow, type GaugeMessages, type GaugeRow } from './gaugeLayout'
import type { PartyCard } from './partyCards'
import type { Panels } from './usePanels'

/** What a close-up shows large: its name, the card it is of, if one, and its bars. */
export interface CloseUp {
    name: string
    card: PartyCard | null
    gauges: readonly GaugeRow[]
}

export interface CloseUpDependencies {
    /** The party's and the foes' cards, shown or hidden under a panel. */
    cards: () => readonly PartyCard[]
    gauges: () => readonly ShownGauge[]
    messages: () => GaugeMessages
    panels: Pick<Panels, 'openPanel' | 'open' | 'close'>
}

export interface CloseUpOfBlocks {
    /** The card or the gauge picked, as it stands now. Null once it is gone. */
    readonly shown: ComputedRef<CloseUp | null>
    openCard: (key: string) => void
    openGauge: (counterId: string) => void
}

/** The close-up of a block of the stage, a card or a corner's gauge clicked or tapped: its names and numbers whole, however small it is drawn. */
export function useCloseUp({ cards, gauges, messages, panels }: CloseUpDependencies): CloseUpOfBlocks {
    const picked = shallowRef<{ cardKey: string } | { counterId: string } | null>(null)

    function cardShown(key: string): CloseUp | null {
        const card = cards().find(candidate => candidate.key === key)

        return card === undefined ? null : { name: card.name, card, gauges: card.gauges }
    }

    function gaugeShown(counterId: string): CloseUp | null {
        const gauge = gauges().find(candidate => candidate.counterId === counterId && candidate.characterId === null)

        return gauge === undefined ? null : { name: gauge.label, card: null, gauges: [gaugeRow(gauge, messages())] }
    }

    const shown = computed(() => {
        const block = picked.value

        if (block === null) {
            return null
        }
        return 'cardKey' in block ? cardShown(block.cardKey) : gaugeShown(block.counterId)
    })

    // Once the block is gone, so is its close-up, giving the stage back its inputs.
    watch(shown, block => {
        if (block === null && panels.openPanel.value === 'closeUp') {
            panels.close()
        }
    }, { flush: 'sync' })

    return {
        shown,
        openCard: key => {
            picked.value = { cardKey: key }
            panels.open('closeUp')
        },
        openGauge: counterId => {
            picked.value = { counterId }
            panels.open('closeUp')
        },
    }
}
