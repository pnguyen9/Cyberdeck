import type { CharacterPicture } from '../format/storyFormat'

/**
 * The party's members in the order the player set, `partyOrder`: those it names first, in its order, then the others
 * in the order given, so that a member joining stands last. The members as given without an order set.
 */
export function partyInOrder<Member extends Pick<CharacterPicture, 'characterId'>>(
    members: readonly Member[],
    order: readonly string[] | undefined,
): readonly Member[] {
    if (order === undefined) {
        return members
    }
    const placeOf = (member: Member) => {
        const place = order.indexOf(member.characterId)

        return place === -1 ? order.length : place
    }

    // The sort keeps the given order between members of the same place: those the order does not name.
    return [...members].sort((first, second) => placeOf(first) - placeOf(second))
}

/**
 * A snapshot with the party in the order the player set, by character, kept for the parties the story sets after. The
 * snapshot as it is without an order.
 */
export function inPartyOrder<Snapshot extends { stage: { party: readonly CharacterPicture[]; partyOrder?: readonly string[] } }>(
    snapshot: Snapshot,
    characterIds: readonly string[] | undefined,
): Snapshot {
    return characterIds === undefined
        ? snapshot
        : { ...snapshot, stage: { ...snapshot.stage, partyOrder: characterIds, party: partyInOrder(snapshot.stage.party, characterIds) } }
}
