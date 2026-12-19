import { cardKey, cardOf, type CharacterPicture, type StageCommand } from '../format/storyFormat'
import { withoutEntry } from '../shared/omit'

/** An overlay on a character: its picture, in front of the character or behind it. */
export interface OverlayOnCharacter {
    picture: CharacterPicture
    behind: boolean
}

/** The pictures laid on a character, `[frame]` and `[overlay]`: on the stage and on its party card. */
export interface CharacterLayers {
    frame?: CharacterPicture
    overlay?: OverlayOnCharacter
}

/** The frames and overlays of the stage, by character, or by foe's card for a lettered foe (`cardKey`). */
export type LayersByCharacter = Readonly<Record<string, CharacterLayers>>

/** The layers with a frame or an overlay given to a character, or taken away from it. */
export function withLayer(layers: LayersByCharacter, command: Extract<StageCommand, { type: 'frame' | 'overlay' }>): LayersByCharacter {
    const key = cardKey(cardOf(command))
    const current = layers[key] ?? {}
    const { frame, overlay } = current
    const changed: CharacterLayers = command.type === 'frame'
        ? { ...(command.picture === null ? {} : { frame: command.picture }), ...(overlay === undefined ? {} : { overlay }) }
        : {
            ...(frame === undefined ? {} : { frame }),
            ...(command.picture === null ? {} : { overlay: { picture: command.picture, behind: command.behind === true } }),
        }

    return changed.frame === undefined && changed.overlay === undefined
        ? withoutEntry(layers, key)
        : { ...layers, [key]: changed }
}

/** The party with a member's picture changed, as `[Ash: hurt]` changes it on the stage. */
export function withMemberPicture(party: readonly CharacterPicture[], picture: CharacterPicture): readonly CharacterPicture[] {
    return party.some(member => member.characterId === picture.characterId)
        ? party.map(member => member.characterId === picture.characterId ? picture : member)
        : party
}
