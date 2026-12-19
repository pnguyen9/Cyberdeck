import { shownCardName } from '../format/cardNames'
import { FOE_LETTERS, type CardRef, type CardRow, type CharacterPicture, type ProjectDocument } from '../format/storyFormat'

/** A foe's card as the stage holds it: its character's picture, and its letter when its character is in the row more than once. */
export interface FoeOnStage extends CharacterPicture {
    letter?: string
}

/** The foes of `[foes: Rat, Rat, Bat]` as cards: each character there more than once lettered in order, `Rat A`, `Rat B`. */
export function letteredFoes(members: readonly CharacterPicture[]): FoeOnStage[] {
    const counts = new Map<string, number>()

    members.forEach(member => counts.set(member.characterId, (counts.get(member.characterId) ?? 0) + 1))
    const lettered = new Map<string, number>()

    return members.map(member => {
        if ((counts.get(member.characterId) ?? 0) < 2) {
            return { ...member }
        }
        const index = lettered.get(member.characterId) ?? 0

        lettered.set(member.characterId, index + 1)
        return { ...member, letter: FOE_LETTERS.charAt(Math.min(index, FOE_LETTERS.length - 1)) }
    })
}

/** Whether a card is the one named: the same character, and the same letter or none on both. */
export function isCard(card: CardRef, named: CardRef): boolean {
    return card.characterId === named.characterId && card.letter === named.letter
}

/** The foes without those named, `[foes: remove Rat A]`: the others keep their letters. */
export function withoutFoes(foes: readonly FoeOnStage[], removed: readonly CardRef[]): readonly FoeOnStage[] {
    return foes.filter(foe => !removed.some(named => isCard(foe, named)))
}

/** The foes with every card of a character showing the picture it changes to, as `[Rat: hurt]` changes it on the stage. */
export function withFoePicture(foes: readonly FoeOnStage[], picture: CharacterPicture): readonly FoeOnStage[] {
    return foes.some(foe => foe.characterId === picture.characterId)
        ? foes.map(foe => foe.characterId === picture.characterId ? { ...foe, expressionId: picture.expressionId } : foe)
        : foes
}

/**
 * The names of the cards a row shows now, `Bryn` or `Rat A`, in order, as players read them in the language the project
 * is read in: those of characters missing from the story left out.
 */
export function cardNamesOf(stage: { party: readonly CardRef[]; foes: readonly CardRef[] }, row: CardRow, project: ProjectDocument): string[] {
    return (row === 'party' ? stage.party : stage.foes).flatMap(card => shownCardName(project, card) ?? [])
}
