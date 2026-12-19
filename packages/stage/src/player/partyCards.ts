import type { ShownGauge, StageCatalog, StageState } from '@cyberdeck/core'
import { characterLayersShown, type CharacterLayersShown } from './characterLayersShown'
import { gaugeRow, type GaugeMessages, type GaugeRow } from './gaugeLayout'

/** A party member's card as drawn: its name plate, its picture or the plain one standing in, its gauges and the pictures laid on it. */
export interface PartyCard {
    characterId: string
    name: string
    /** The picture's description, `name, expression`, for those who do not see it. */
    pictureName: string
    imageUrl: string | null
    /** The name's first letter, large on the plain picture standing in for one without a file. */
    initial: string
    gauges: GaugeRow[]
    layers: CharacterLayersShown
}

/** How wide a frame's edges are drawn on a card, smaller than on the stage. */
const CARD_FRAME_WIDTH = 20

/** The party's cards, `[party]`, in order, each with the gauges shown on it, `[gauge: … on Bryn]`. */
export function partyCards(
    stage: Pick<StageState, 'party' | 'layers'>,
    gauges: readonly ShownGauge[],
    catalog: Pick<StageCatalog, 'characterName' | 'expressionName' | 'expressionUrl'>,
    messages: GaugeMessages,
): PartyCard[] {
    return stage.party.map(({ characterId, expressionId }) => {
        const name = catalog.characterName(characterId)

        return {
            characterId,
            name,
            pictureName: `${name}, ${catalog.expressionName(characterId, expressionId)}`,
            imageUrl: catalog.expressionUrl(characterId, expressionId),
            initial: name.charAt(0).toUpperCase(),
            gauges: gauges.filter(gauge => gauge.characterId === characterId).map(gauge => gaugeRow(gauge, messages)),
            layers: characterLayersShown(stage.layers[characterId], catalog, CARD_FRAME_WIDTH),
        }
    })
}
