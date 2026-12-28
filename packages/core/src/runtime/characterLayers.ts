import { cardKey, cardOf, type CharacterPicture, type StageCommand } from '../format/storyFormat'
import { withoutEntry } from '../shared/omit'

/** An overlay on a character: its picture, in front of the character or behind it. */
interface OverlayOnCharacter {
    picture: CharacterPicture
    behind: boolean
}

/** The pictures laid on a character, `[frame]` and `[overlay]`: on the stage and on its party card. */
export interface CharacterLayers {
    frame?: CharacterPicture
    /** The overlays from the one laid first to the last, drawn over the others. */
    overlays?: readonly OverlayOnCharacter[]
}

/** The frames and overlays of the stage, by character, or by foe's card for a lettered foe (`cardKey`). */
export type LayersByCharacter = Readonly<Record<string, CharacterLayers>>

const isPicture = (first: CharacterPicture, second: CharacterPicture) =>
    first.characterId === second.characterId && first.expressionId === second.expressionId

/**
 * A character's overlays as a command changes them: one in place of all, none, one more over the others (one already
 * there keeps its place), or one taken away, the others staying.
 */
function withOverlay(overlays: readonly OverlayOnCharacter[], command: Extract<StageCommand, { type: 'overlay' }>): readonly OverlayOnCharacter[] {
    const { picture, change } = command

    if (picture === null) {
        return []
    }
    const laid = { picture, behind: command.behind === true }

    if (change === 'remove') {
        return overlays.filter(overlay => !isPicture(overlay.picture, picture))
    }

    if (change === undefined) {
        return [laid]
    }
    return overlays.some(overlay => isPicture(overlay.picture, picture))
        ? overlays.map(overlay => isPicture(overlay.picture, picture) ? laid : overlay)
        : [...overlays, laid]
}

/** The layers with a frame or an overlay given to a character, or taken away from it. */
export function withLayer(layers: LayersByCharacter, command: Extract<StageCommand, { type: 'frame' | 'overlay' }>): LayersByCharacter {
    const key = cardKey(cardOf(command))
    const current = layers[key] ?? {}
    const frame = command.type === 'frame' ? command.picture : current.frame ?? null
    const overlays = command.type === 'overlay' ? withOverlay(current.overlays ?? [], command) : current.overlays ?? []
    const changed: CharacterLayers = { ...(frame === null ? {} : { frame }), ...(overlays.length === 0 ? {} : { overlays }) }

    return frame === null && overlays.length === 0
        ? withoutEntry(layers, key)
        : { ...layers, [key]: changed }
}

/** The party with a member's picture changed, as `[Ash: hurt]` changes it on the stage. */
export function withMemberPicture(party: readonly CharacterPicture[], picture: CharacterPicture): readonly CharacterPicture[] {
    return party.some(member => member.characterId === picture.characterId)
        ? party.map(member => member.characterId === picture.characterId ? picture : member)
        : party
}
