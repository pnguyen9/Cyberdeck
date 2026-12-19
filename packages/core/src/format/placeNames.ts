import { marksByLetter } from './dungeons'
import { wordsIn } from './wordsByLanguage'
import type { ProjectDocument, StoredDungeon } from './storyFormat'

/**
 * The name of the place where the party walks, as players read it over the message box: the dungeon's, or the name
 * of the last named square the party stepped onto. Each language's text names places in its own words, kept by
 * language code like an ending's name.
 */

/** The most characters of a place's name that fit beside the compass over the message box. */
export const MAXIMUM_PLACE_NAME_LENGTH = 40

/**
 * The name players read of where the party stands in a dungeon: the name of the named square it last stepped onto
 * (`area`, that square's letter), else the dungeon's own, else the name the story knows the dungeon by.
 */
export function placeNameOf(dungeon: StoredDungeon, area: string | undefined, project: ProjectDocument): string {
    const areaNames = area === undefined ? undefined : marksByLetter(dungeon).get(area)?.named

    return wordsIn(areaNames, project) ?? wordsIn(dungeon.named, project) ?? dungeon.name
}
