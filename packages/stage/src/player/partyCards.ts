import { cardKey, type CardRef, type CardRow, type CharacterPicture, type ShownGauge, type StageCatalog, type StageState } from '@cyberdeck/core'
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
    /** The picture drawn inside the frame's edges when a frame is laid on the card, so that no part of it lies under them. */
    pictureStyle: Record<string, string>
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

/**
 * The cards of a row, in order, each with the gauges shown on it: the party's, `[party]`, `[gauge: … on Bryn]`, or the
 * foes', `[foes]`, each lettered among others of its character, `on Rat A`.
 */
export function rowCards(
    row: CardRow,
    stage: Pick<StageState, CardRow | 'layers'>,
    gauges: readonly ShownGauge[],
    catalog: CardCatalog,
    messages: GaugeMessages,
): PartyCard[] {
    const members: readonly (CharacterPicture & CardRef)[] = stage[row]

    return members.map(member => {
        const { characterId, expressionId, letter } = member
        const { key, name } = cardIdentity(member, catalog.characterName)
        const layers = stage.layers[key]

        return {
            characterId,
            key,
            name,
            pictureName: `${name}, ${catalog.expressionName(characterId, expressionId)}`,
            imageUrl: catalog.expressionUrl(characterId, expressionId),
            initial: name.charAt(0).toUpperCase(),
            gauges: gauges.filter(gauge => gauge.characterId === characterId && gauge.letter === (letter ?? null)).map(gauge => gaugeRow(gauge, messages)),
            layers: characterLayersShown(layers, catalog, CARD_FRAME_WIDTH),
            pictureStyle: layers?.frame === undefined ? {} : { padding: `${String(CARD_FRAME_WIDTH)}px` },
        }
    })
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

/**
 * The party's cards beside a framed view: the first half on the left, the rest on the right, each column read from the
 * top, so that the party reads in the same order as in a row, from left to right.
 */
export interface BesideColumns {
    left: PartyCard[]
    right: PartyCard[]
}

/** Where a card of the party stands beside a framed view, by its place in the party of `count`: its column and its line in it, from 0. */
export function besidePlace(place: number, count: number): { column: 'left' | 'right'; line: number } {
    const leftCount = Math.ceil(count / 2)

    return place < leftCount ? { column: 'left', line: place } : { column: 'right', line: place - leftCount }
}

/** The party's cards in the two columns beside a framed view, `besidePlace`. */
export function besideColumns(cards: readonly PartyCard[]): BesideColumns {
    const columnOf = (place: number) => besidePlace(place, cards.length).column

    return { left: cards.filter((_card, place) => columnOf(place) === 'left'), right: cards.filter((_card, place) => columnOf(place) === 'right') }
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
