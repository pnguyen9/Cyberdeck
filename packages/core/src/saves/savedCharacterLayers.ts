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

/** An overlay on a character, as a save writes it. */
export type SavedOverlay = SavedPicture & { behind?: true }

/** The frame and the overlays on a character, as a save writes them. */
export interface SavedLayers {
    frame?: SavedPicture
    /** The only overlay, or the first laid of several. */
    overlay?: SavedOverlay
    /** The overlays laid over the first, in their order. Since 3.20. */
    moreOverlays?: SavedOverlay[]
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
    /** Character name, or a lettered foe's card name (`Rat A`) → its frame and overlays. */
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
    const [overlay, ...moreOverlays] = (layers.overlays ?? []).flatMap((laid): SavedOverlay[] => {
        const names = pictureNames(project, laid.picture)

        return names === undefined ? [] : [{ ...names, ...(laid.behind ? { behind: true } : {}) }]
    })

    return {
        ...(frame === undefined ? {} : { frame }),
        ...(overlay === undefined ? {} : { overlay }),
        ...(moreOverlays.length === 0 ? {} : { moreOverlays }),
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
        const savedOverlays = [...savedOnCharacter.overlay === undefined ? [] : [savedOnCharacter.overlay], ...savedOnCharacter.moreOverlays ?? []]
        const overlays = savedOverlays.flatMap(overlay => {
            const picture = pictureFromSave(project, overlay)

            return picture === undefined ? [] : [{ picture, behind: overlay.behind === true }]
        })

        if (card !== undefined && (frame !== undefined || overlays.length > 0)) {
            layers[cardKey(card)] = {
                ...(frame === undefined ? {} : { frame }),
                ...(overlays.length === 0 ? {} : { overlays }),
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

function isSavedOverlay(overlay: unknown): boolean {
    return isSavedPicture(overlay) && isRecord(overlay) && (overlay.behind === undefined || overlay.behind === true)
}

/** Whether a value is a list no longer than a save may hold, each of its items as `isItem` wants it. */
function isShortListOf(list: unknown, isItem: (item: unknown) => boolean): boolean {
    return Array.isArray(list) && list.length <= MAXIMUM_SAVED_ENTRIES && list.every(isItem)
}

function isSavedLayers(layers: unknown): boolean {
    return isRecord(layers)
        && (layers.frame === undefined || isSavedPicture(layers.frame))
        && (layers.overlay === undefined || isSavedOverlay(layers.overlay))
        && (layers.moreOverlays === undefined || isShortListOf(layers.moreOverlays, isSavedOverlay))
}

function isSavedFoe(foe: unknown): boolean {
    return isSavedPicture(foe) && isRecord(foe) && (foe.letter === undefined || (isString(foe.letter) && /^[A-Z]$/.test(foe.letter)))
}

/** Whether a saved stage's cards and layers are as a save writes them. */
export function isSavedCharacterLayers(stage: Record<string, unknown>): boolean {
    const { party, partyOrder, partyAtTop, partyHiddenWhileWalking, layers, foes } = stage

    return (partyAtTop === undefined || partyAtTop === true)
        && (partyHiddenWhileWalking === undefined || partyHiddenWhileWalking === true)
        && (foes === undefined || isShortListOf(foes, isSavedFoe))
        && (party === undefined || isShortListOf(party, isSavedPicture))
        && (partyOrder === undefined || isShortListOf(partyOrder, isString))
        && (layers === undefined || (isRecord(layers) && Object.keys(layers).length <= MAXIMUM_SAVED_ENTRIES
            && Object.values(layers).every(isSavedLayers)))
}
