import type { Facing, Framing, ProjectDocument } from '../format/storyFormat'
import { omit } from '../shared/omit'

export function setDrawnFacing(project: ProjectDocument, characterId: string, drawnFacing: Facing | null, now: string): ProjectDocument {
    return {
        ...project,
        characters: project.characters.map(character => character.id === characterId ? { ...character, drawnFacing } : character),
        updatedAt: now,
    }
}

/** The colour of a character's name on their plate, `#rrggbb`, or null for the plate's own. */
export function setNameColor(project: ProjectDocument, characterId: string, nameColor: string | null, now: string): ProjectDocument {
    return {
        ...project,
        characters: project.characters.map(character => {
            if (character.id !== characterId) {
                return character
            }
            const rest = omit(character, 'nameColor')

            return nameColor === null ? rest : { ...rest, nameColor }
        }),
        updatedAt: now,
    }
}

/**
 * How a character's pictures are drawn, or null to draw them as the project does. With no character,
 * the project's own way.
 */
export function setFraming(project: ProjectDocument, characterId: string | null, framing: Framing | null, now: string): ProjectDocument {
    if (characterId === null) {
        const rest = omit(project, 'characterFraming')

        return { ...(framing === null || framing === 'fullBody' ? rest : { ...rest, characterFraming: framing }), updatedAt: now }
    }
    return {
        ...project,
        characters: project.characters.map(character => {
            if (character.id !== characterId) {
                return character
            }
            const rest = omit(character, 'framing')

            return framing === null ? rest : { ...rest, framing }
        }),
        updatedAt: now,
    }
}
