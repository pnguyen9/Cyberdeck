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
 * Where the party's cards stand: beside a walk's or a street's framed view, in a column on either side of it;
 * otherwise in a row along the bottom edge of the stage, under the text box, or along the top edge, `[party: … at the top]`.
 */
export type PartyPlace = 'beside' | 'bottom' | 'top'

/**
 * Where the party's cards stand, from the stage and whether a framed view shows. Null without a party, and beside a
 * framed view when the party hides there, `[party: …, hidden while walking]`.
 */
export function partyPlace(stage: Pick<StageState, 'party' | 'partyAtTop' | 'partyHiddenWhileWalking'>, isViewFramed: boolean): PartyPlace | null {
    if (stage.party.length === 0 || (isViewFramed && stage.partyHiddenWhileWalking)) {
        return null
    }

    if (isViewFramed) {
        return 'beside'
    }
    return stage.partyAtTop ? 'top' : 'bottom'
}

/** The least cards a column beside the view shows: the places a party member leaves empty show a card's back. */
const CARDS_PER_COLUMN = 2

/** The party's cards beside a framed view: the first on the left, the second on the right, and so on, and the backs filling each column. */
export interface BesideColumns {
    left: PartyCard[]
    right: PartyCard[]
    backs: { left: number; right: number }
}

/** The party's cards in the two columns beside a framed view, alternating from the left, each column filled with backs. */
export function besideColumns(cards: readonly PartyCard[]): BesideColumns {
    const left = cards.filter((_card, index) => index % 2 === 0)
    const right = cards.filter((_card, index) => index % 2 === 1)

    return { left, right, backs: { left: Math.max(0, CARDS_PER_COLUMN - left.length), right: Math.max(0, CARDS_PER_COLUMN - right.length) } }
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
