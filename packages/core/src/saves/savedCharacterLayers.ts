import { normalizeName } from '../format/names'
import type { CharacterPicture, ProjectDocument } from '../format/storyFormat'
import type { CharacterLayers, LayersByCharacter } from '../runtime/characterLayers'
import type { StageState } from '../runtime/stageState'
import { isRecord, isString } from '../shared/jsonValues'

/** A character's picture as a save writes it, by names. */
export interface SavedPicture {
    character: string
    expression: string
}

/** The frame and the overlay on a character, as a save writes them. */
export interface SavedLayers {
    frame?: SavedPicture
    overlay?: SavedPicture & { behind?: true }
}

/** The party's cards and the pictures laid on characters, as a save writes them. Since 3.13. */
export interface SavedCharacterLayers {
    party?: SavedPicture[]
    /** The party's row runs along the top edge, `[party: … at the top]`. */
    partyAtTop?: true
    /** Character name → its frame and overlay. */
    layers?: Record<string, SavedLayers>
}

/** Far more cards or characters than a stage shows: a save holding more is refused. */
const MAXIMUM_SAVED_ENTRIES = 100

function pictureNames(project: ProjectDocument, picture: CharacterPicture): SavedPicture | undefined {
    const character = project.characters.find(candidate => candidate.id === picture.characterId)
    const expression = character?.expressions.find(candidate => candidate.id === picture.expressionId)

    return character === undefined || expression === undefined ? undefined : { character: character.name, expression: expression.name }
}

function savedLayers(project: ProjectDocument, layers: CharacterLayers): SavedLayers {
    const frame = layers.frame === undefined ? undefined : pictureNames(project, layers.frame)
    const overlay = layers.overlay === undefined ? undefined : pictureNames(project, layers.overlay.picture)

    return {
        ...(frame === undefined ? {} : { frame }),
        ...(overlay === undefined ? {} : { overlay: { ...overlay, ...(layers.overlay?.behind === true ? { behind: true as const } : {}) } }),
    }
}

/** The party and the layers of a stage, by names, each left out when there is none. Characters missing from the story are left out. */
export function savedCharacterLayers(project: ProjectDocument, stage: Pick<StageState, 'party' | 'partyAtTop' | 'layers'>): SavedCharacterLayers {
    const party = stage.party.flatMap(member => pictureNames(project, member) ?? [])
    const layers = Object.entries(stage.layers).flatMap(([characterId, onCharacter]) => {
        const name = project.characters.find(candidate => candidate.id === characterId)?.name
        const saved = savedLayers(project, onCharacter)

        return name === undefined || (saved.frame === undefined && saved.overlay === undefined) ? [] : [[name, saved] as const]
    })

    return {
        ...(party.length === 0 ? {} : { party }),
        ...(party.length > 0 && stage.partyAtTop ? { partyAtTop: true as const } : {}),
        ...(layers.length === 0 ? {} : { layers: Object.fromEntries(layers) }),
    }
}

function pictureFromSave(project: ProjectDocument, saved: SavedPicture): CharacterPicture | undefined {
    const character = project.characters.find(candidate => normalizeName(candidate.name) === normalizeName(saved.character))
    const expression = character?.expressions.find(candidate => normalizeName(candidate.name) === normalizeName(saved.expression))

    return character === undefined || expression === undefined ? undefined : { characterId: character.id, expressionId: expression.id }
}

/** The party and the layers a save holds, through their names: those missing from the story are left out. */
export function characterLayersFromSave(
    project: ProjectDocument,
    saved: SavedCharacterLayers,
): Pick<StageState, 'party' | 'partyAtTop' | 'layers'> {
    const layers: Record<string, CharacterLayers> = {}

    for (const [name, savedOnCharacter] of Object.entries(saved.layers ?? {})) {
        const character = project.characters.find(candidate => normalizeName(candidate.name) === normalizeName(name))
        const frame = savedOnCharacter.frame === undefined ? undefined : pictureFromSave(project, savedOnCharacter.frame)
        const overlay = savedOnCharacter.overlay === undefined ? undefined : pictureFromSave(project, savedOnCharacter.overlay)

        if (character !== undefined && (frame !== undefined || overlay !== undefined)) {
            layers[character.id] = {
                ...(frame === undefined ? {} : { frame }),
                ...(overlay === undefined ? {} : { overlay: { picture: overlay, behind: savedOnCharacter.overlay?.behind === true } }),
            }
        }
    }
    return {
        party: (saved.party ?? []).flatMap(member => pictureFromSave(project, member) ?? []),
        partyAtTop: saved.partyAtTop === true,
        layers: layers satisfies LayersByCharacter,
    }
}

function isSavedPicture(picture: unknown): boolean {
    return isRecord(picture) && isString(picture.character) && isString(picture.expression)
}

function isSavedLayers(layers: unknown): boolean {
    return isRecord(layers)
        && (layers.frame === undefined || isSavedPicture(layers.frame))
        && (layers.overlay === undefined || (isSavedPicture(layers.overlay) && isRecord(layers.overlay)
            && (layers.overlay.behind === undefined || layers.overlay.behind === true)))
}

/** Whether a saved stage's party and layers are as a save writes them. */
export function isSavedCharacterLayers(stage: Record<string, unknown>): boolean {
    const { party, partyAtTop, layers } = stage

    return (partyAtTop === undefined || partyAtTop === true)
        && (party === undefined || (Array.isArray(party) && party.length <= MAXIMUM_SAVED_ENTRIES && party.every(isSavedPicture)))
        && (layers === undefined || (isRecord(layers) && Object.keys(layers).length <= MAXIMUM_SAVED_ENTRIES
            && Object.values(layers).every(isSavedLayers)))
}
