import { cardKey, type CardRef, type CharacterPicture, type ShownGauge, type StageCatalog, type StageState } from '@cyberdeck/core'
import { characterLayersShown, type CharacterLayersShown } from './characterLayersShown'
import { gaugeRow, type GaugeMessages, type GaugeRow } from './gaugeLayout'

/**
 * A party member's or a foe's card as drawn: its name plate, a lettered foe's with its letter (`Rat A`), its picture or
 * the plain one standing in, its gauges and the pictures laid on it.
 */
export interface PartyCard {
    characterId: string
    /** The card among the stage's layers and effects, `cardKey`. */
    key: string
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

/** A card as the player tells it from the others: its character, its `cardKey` and its name, lettered for a foe (`Rat A`). */
export type CardIdentity = Pick<PartyCard, 'characterId' | 'key' | 'name'>

/** Who a card is: its character, its key among the stage's layers and its name, `Rat A` for a lettered foe. */
export function cardIdentity(card: CardRef, characterName: (characterId: string) => string): CardIdentity {
    const name = characterName(card.characterId)

    return { characterId: card.characterId, key: cardKey(card), name: card.letter === undefined ? name : `${name} ${card.letter}` }
}

type CardCatalog = Pick<StageCatalog, 'characterName' | 'expressionName' | 'expressionUrl'>

/** The cards of a row, in order, each with the gauges shown on it, `[gauge: … on Bryn]`, `on Rat A`. */
function cardsOf(
    members: readonly (CharacterPicture & CardRef)[],
    stage: Pick<StageState, 'layers'>,
    gauges: readonly ShownGauge[],
    catalog: CardCatalog,
    messages: GaugeMessages,
): PartyCard[] {
    return members.map(member => {
        const { characterId, expressionId, letter } = member
        const characterName = catalog.characterName(characterId)
        const { key, name } = cardIdentity(member, catalog.characterName)

        return {
            characterId,
            key,
            name,
            pictureName: `${name}, ${catalog.expressionName(characterId, expressionId)}`,
            imageUrl: catalog.expressionUrl(characterId, expressionId),
            initial: characterName.charAt(0).toUpperCase(),
            gauges: gauges.filter(gauge => gauge.characterId === characterId && gauge.letter === (letter ?? null)).map(gauge => gaugeRow(gauge, messages)),
            layers: characterLayersShown(stage.layers[key], catalog, CARD_FRAME_WIDTH),
        }
    })
}

/** The party's cards, `[party]`, in order, each with the gauges shown on it, `[gauge: … on Bryn]`. */
export function partyCards(
    stage: Pick<StageState, 'party' | 'layers'>,
    gauges: readonly ShownGauge[],
    catalog: CardCatalog,
    messages: GaugeMessages,
): PartyCard[] {
    return cardsOf(stage.party, stage, gauges, catalog, messages)
}

/** The foes' cards, `[foes]`, in order, each lettered among others of its character, with the gauges shown on it, `on Rat A`. */
export function foeCards(
    stage: Pick<StageState, 'foes' | 'layers'>,
    gauges: readonly ShownGauge[],
    catalog: CardCatalog,
    messages: GaugeMessages,
): PartyCard[] {
    return cardsOf(stage.foes, stage, gauges, catalog, messages)
}

/**
 * Where the party's row stands: under a walk's or a street's framed view, between the view and the message box;
 * otherwise along the bottom edge of the stage, under the text box, or along the top edge, `[party: … at the top]`.
 */
export type PartyPlace = 'underView' | 'bottom' | 'top'

/** Where the party's row stands, from the stage and whether a framed view shows. Null without a party. */
export function partyPlace(stage: Pick<StageState, 'party' | 'partyAtTop'>, isViewFramed: boolean): PartyPlace | null {
    if (stage.party.length === 0) {
        return null
    }

    if (isViewFramed) {
        return 'underView'
    }
    return stage.partyAtTop ? 'top' : 'bottom'
}

/**
 * Where the foes' row stands: along the top of a walk's or a street's framed view, else along the top edge of the
 * stage, under the party's row when that runs along it too. Null without foes.
 */
export type FoesPlace = 'overView' | 'top'

/** Where the foes' row stands, from the stage and whether a framed view shows. Null without foes. */
export function foesPlace(stage: Pick<StageState, 'foes'>, isViewFramed: boolean): FoesPlace | null {
    if (stage.foes.length === 0) {
        return null
    }
    return isViewFramed ? 'overView' : 'top'
}
