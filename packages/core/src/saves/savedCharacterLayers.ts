import { cardName, cardNamed } from '../format/cardNames'
import { normalizeName } from '../format/names'
import { cardKey, type CharacterPicture, type ProjectDocument } from '../format/storyFormat'
import type { CharacterLayers, LayersByCharacter } from '../runtime/characterLayers'
import type { FoeOnStage } from '../runtime/foeCards'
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

/** The party's and the foes' cards and the pictures laid on characters, as a save writes them. Since 3.13. */
export interface SavedCharacterLayers {
    party?: SavedPicture[]
    /** The order the player set the party in, by character name. Since 3.16. */
    partyOrder?: string[]
    /** The party's row runs along the top edge, `[party: … at the top]`. */
    partyAtTop?: true
    /** The party's cards are hidden beside a walk's or a street's view, `[party: …, hidden while walking]`. */
    partyHiddenWhileWalking?: true
    /** Character name, or a lettered foe's card name (`Rat A`) → its frame and overlay. */
    layers?: Record<string, SavedLayers>
    /** The foes' cards, each with its letter when it has one. */
    foes?: (SavedPicture & { letter?: string })[]
}

type CardsOnStage = Pick<StageState, 'party' | 'partyOrder' | 'partyAtTop' | 'partyHiddenWhileWalking' | 'layers' | 'foes'>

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

/** The name of the card holding layers under a key of the stage's (`cardKey`): a character's, or a lettered foe's, `Rat A`. */
function nameOfCardKey(project: ProjectDocument, key: string, foes: readonly FoeOnStage[]): string | undefined {
    const card = [...foes, { characterId: key }].find(candidate => cardKey(candidate) === key)

    return card === undefined ? undefined : cardName(project.characters, card)
}

/** The foes' cards by names, with their letters: those whose character is missing from the story are left out. */
function savedFoes(project: ProjectDocument, foes: readonly FoeOnStage[]): NonNullable<SavedCharacterLayers['foes']> {
    return foes.flatMap(foe => {
        const names = pictureNames(project, foe)

        return names === undefined ? [] : [{ ...names, ...(foe.letter === undefined ? {} : { letter: foe.letter }) }]
    })
}

/** The cards and the layers of a stage, by names, each left out when there is none. Characters missing from the story are left out. */
export function savedCharacterLayers(project: ProjectDocument, stage: CardsOnStage): SavedCharacterLayers {
    const party = stage.party.flatMap(member => pictureNames(project, member) ?? [])
    const partyOrder = (stage.partyOrder ?? []).flatMap(characterId => project.characters.find(character => character.id === characterId)?.name ?? [])
    const foes = savedFoes(project, stage.foes)
    const layers = Object.entries(stage.layers).flatMap(([key, onCharacter]) => {
        const name = nameOfCardKey(project, key, stage.foes)
        const saved = savedLayers(project, onCharacter)

        return name === undefined || (saved.frame === undefined && saved.overlay === undefined) ? [] : [[name, saved] as const]
    })

    return {
        ...(party.length === 0 ? {} : { party }),
        ...(partyOrder.length === 0 ? {} : { partyOrder }),
        ...(party.length > 0 && stage.partyAtTop ? { partyAtTop: true as const } : {}),
        ...(party.length > 0 && stage.partyHiddenWhileWalking ? { partyHiddenWhileWalking: true as const } : {}),
        ...(layers.length === 0 ? {} : { layers: Object.fromEntries(layers) }),
        ...(foes.length === 0 ? {} : { foes }),
    }
}

function pictureFromSave(project: ProjectDocument, saved: SavedPicture): CharacterPicture | undefined {
    const character = project.characters.find(candidate => normalizeName(candidate.name) === normalizeName(saved.character))
    const expression = character?.expressions.find(candidate => normalizeName(candidate.name) === normalizeName(saved.expression))

    return character === undefined || expression === undefined ? undefined : { characterId: character.id, expressionId: expression.id }
}

/** The cards and the layers a save holds, through their names: those missing from the story are left out. */
export function characterLayersFromSave(project: ProjectDocument, saved: SavedCharacterLayers): CardsOnStage {
    const layers: Record<string, CharacterLayers> = {}

    for (const [name, savedOnCharacter] of Object.entries(saved.layers ?? {})) {
        const card = cardNamed(project.characters, name)
        const frame = savedOnCharacter.frame === undefined ? undefined : pictureFromSave(project, savedOnCharacter.frame)
        const overlay = savedOnCharacter.overlay === undefined ? undefined : pictureFromSave(project, savedOnCharacter.overlay)

        if (card !== undefined && (frame !== undefined || overlay !== undefined)) {
            layers[cardKey(card)] = {
                ...(frame === undefined ? {} : { frame }),
                ...(overlay === undefined ? {} : { overlay: { picture: overlay, behind: savedOnCharacter.overlay?.behind === true } }),
            }
        }
    }
    const partyOrder = saved.partyOrder?.flatMap(name => project.characters.find(character => normalizeName(character.name) === normalizeName(name))?.id ?? [])

    return {
        party: (saved.party ?? []).flatMap(member => pictureFromSave(project, member) ?? []),
        ...(partyOrder === undefined ? {} : { partyOrder }),
        partyAtTop: saved.partyAtTop === true,
        partyHiddenWhileWalking: saved.partyHiddenWhileWalking === true,
        layers: layers satisfies LayersByCharacter,
        foes: (saved.foes ?? []).flatMap(foe => {
            const picture = pictureFromSave(project, foe)

            return picture === undefined ? [] : [{ ...picture, ...(foe.letter === undefined ? {} : { letter: foe.letter }) }]
        }),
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

function isSavedFoe(foe: unknown): boolean {
    return isSavedPicture(foe) && isRecord(foe) && (foe.letter === undefined || (isString(foe.letter) && /^[A-Z]$/.test(foe.letter)))
}

/** Whether a saved stage's cards and layers are as a save writes them. */
export function isSavedCharacterLayers(stage: Record<string, unknown>): boolean {
    const { party, partyOrder, partyAtTop, partyHiddenWhileWalking, layers, foes } = stage

    return (partyAtTop === undefined || partyAtTop === true)
        && (partyHiddenWhileWalking === undefined || partyHiddenWhileWalking === true)
        && (foes === undefined || (Array.isArray(foes) && foes.length <= MAXIMUM_SAVED_ENTRIES && foes.every(isSavedFoe)))
        && (party === undefined || (Array.isArray(party) && party.length <= MAXIMUM_SAVED_ENTRIES && party.every(isSavedPicture)))
        && (partyOrder === undefined || (Array.isArray(partyOrder) && partyOrder.length <= MAXIMUM_SAVED_ENTRIES && partyOrder.every(isString)))
        && (layers === undefined || (isRecord(layers) && Object.keys(layers).length <= MAXIMUM_SAVED_ENTRIES
            && Object.values(layers).every(isSavedLayers)))
}
