import { firstLanguageOf } from './languages'
import { withoutEntry } from '../shared/omit'
import type { ProjectDocument } from './storyFormat'

/**
 * Words a story keeps once per language, by language code, as each language's text writes them: a place's name, a
 * dungeon's line, what a decision's value or a name in the Journal reads as. A text in one language changes only its
 * own language's words.
 */
export type WordsByLanguage = Readonly<Record<string, string>>

/** Words by language with those a text in `language` writes, or without that language's when it writes none. */
export function withWordsIn<Words extends string>(
    words: Readonly<Record<string, Words>> | undefined,
    language: string,
    written: Words | undefined,
): Record<string, Words> | undefined {
    const others = withoutEntry(words ?? {}, language)
    const kept = written === undefined ? others : { ...others, [language]: written }

    return Object.keys(kept).length === 0 ? undefined : kept
}

/** The words in the language the project is read in (`projectIn`), else in its first language. Undefined when it has neither. */
export function wordsIn<Words extends string>(words: Readonly<Record<string, Words>> | undefined, project: ProjectDocument): Words | undefined {
    return words?.[project.locale] ?? words?.[firstLanguageOf(project)]
}
