import { firstLanguageOf } from './languages'
import { marksByLetter } from './dungeons'
import { withoutEntry } from '../shared/omit'
import type { ProjectDocument, StoredDungeon } from './storyFormat'

/**
 * The name of the place where the party walks, as players read it over the message box: the dungeon's, or the name
 * of the last named square the party stepped onto. Each language's text names places in its own words, kept by
 * language code like an ending's name.
 */

/** The most characters of a place's name that fit beside the compass over the message box. */
export const MAXIMUM_PLACE_NAME_LENGTH = 40

/** Names by language with the one a text in `language` writes, or without that language's when it writes none. */
export function withNameIn(
    names: Readonly<Record<string, string>> | undefined,
    language: string,
    written: string | undefined,
): Record<string, string> | undefined {
    const others = withoutEntry(names ?? {}, language)
    const kept = written === undefined ? others : { ...others, [language]: written }

    return Object.keys(kept).length === 0 ? undefined : kept
}

/** A name in the language the project is read in (`projectIn`), else in its first language. Undefined when it has neither. */
export function nameIn(names: Readonly<Record<string, string>> | undefined, project: ProjectDocument): string | undefined {
    return names?.[project.locale] ?? names?.[firstLanguageOf(project)]
}

/**
 * The name players read of where the party stands in a dungeon: the name of the named square it last stepped onto
 * (`area`, that square's letter), else the dungeon's own, else the name the story knows the dungeon by.
 */
export function placeNameOf(dungeon: StoredDungeon, area: string | undefined, project: ProjectDocument): string {
    const areaNames = area === undefined ? undefined : marksByLetter(dungeon).get(area)?.named

    return nameIn(areaNames, project) ?? nameIn(dungeon.named, project) ?? dungeon.name
}
