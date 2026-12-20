import type { Messages } from '../i18n/messages'

/** What completion suggests in a tag, and the arguments it reads: shared by the completers of every directive. */

/** The names a project gives, to suggest them in tags. */
export interface TagVocabulary {
    characters: { name: string; expressions: string[] }[]
    backgrounds: string[]
    music: string[]
    sounds: string[]
    illustrations: string[]
    videos: string[]
    positions: string[]
    decisions: { name: string; values: string[] }[]
    counters: string[]
    /** The foe cards' counters, `HP of Rat A`, for the tags changing, testing or showing a counter on a bar. */
    foeCounters?: string[]
    endings: string[]
    /** Names of the scenes, for `[play: …]`. */
    scenes: string[]
    /** Names of the dungeons, for `[walk: …]`. */
    dungeons?: string[]
    /** Names of the declared styles, for `[style: …]`. */
    styles: string[]
    memories: string[]
}

export interface Completion {
    /** The text from `from` to the caret is replaced by the item chosen. */
    from: number
    /** `insert` ends with `]` when the item completes the tag. */
    items: { label: string; insert: string; detail: string }[]
}

const MAXIMUM_ITEMS = 8

export type TagDetails = Messages['tagText']['details']

/** What is typed after a directive's colon, up to the caret. */
export interface TagArgument {
    /** The directive's name, in lower case. */
    name: string
    /** Everything after the colon, spaces included. */
    text: string
    /** The argument without the spaces before it. */
    whole: string
    /** Where `whole` starts in the text. */
    wholeFrom: number
    /** The word being typed, empty after a space. */
    lastWord: string
    /** Where `lastWord` starts in the text. */
    wordFrom: number
    /** The words before the one being typed. */
    previousWords: string[]
    caret: number
    vocabulary: TagVocabulary
    details: TagDetails
}

export function tagArgument(name: string, text: string, caret: number, vocabulary: TagVocabulary, details: TagDetails): TagArgument {
    const whole = text.trimStart()
    const lastWord = /\S*$/.exec(text)?.[0] ?? ''

    return {
        name,
        text,
        whole,
        wholeFrom: caret - whole.length,
        lastWord,
        wordFrom: caret - lastWord.length,
        previousWords: text.slice(0, text.length - lastWord.length).trim().split(/\s+/).filter(word => word !== ''),
        caret,
        vocabulary,
        details,
    }
}

export type ArgumentCompleter = (argument: TagArgument) => Completion | null

/** The items the whole argument so far starts, to replace it. */
export function completingArgument(argument: TagArgument, items: Completion['items']): Completion | null {
    return completion(argument.wholeFrom, items.filter(item => startsWith(item.label, argument.whole)))
}

/** The items the word being typed starts, to replace that word. */
export function completingWord(argument: TagArgument, items: Completion['items']): Completion | null {
    return completion(argument.wordFrom, items.filter(item => startsWith(item.label, argument.lastWord)))
}

/** Names that are all the directive takes: choosing one closes the tag. */
export function closing(candidates: readonly string[], detail: string): Completion['items'] {
    return candidates.map(candidate => ({ label: candidate, insert: `${candidate}]`, detail }))
}

/** Words in the middle of a tag: the space that follows comes with them, to go on typing. */
export function words(candidates: readonly string[], detail: string): Completion['items'] {
    return candidates.map(candidate => ({ label: candidate, insert: `${candidate} `, detail }))
}

/** The counters a tag may change, test or show on a bar, each worded as what it is: the project's, then the foe cards'. */
export function counterWords(vocabulary: TagVocabulary, details: TagDetails): Completion['items'] {
    return [...words(vocabulary.counters, details.counter), ...words(vocabulary.foeCounters ?? [], details.foeCounter)]
}

/**
 * What may follow in a condition:
 * - a decision, then `is`, then one of its values;
 * - a counter, then a comparison;
 * - a memory or an ending.
 */
export function conditionWords(
    previousWords: readonly string[],
    vocabulary: TagVocabulary,
    details: Messages['tagText']['details'],
): Completion['items'] {
    const lowerWords = previousWords.map(word => word.toLowerCase())
    const last = lowerWords.at(-1)

    if (last === 'is' || (last === 'not' && lowerWords.at(-2) === 'is')) {
        const isIndex = lowerWords.lastIndexOf('is')
        const connective = Math.max(lowerWords.lastIndexOf('and', isIndex), lowerWords.lastIndexOf('or', isIndex))
        const decisionName = previousWords.slice(connective + 1, isIndex).join(' ')
        const decision = vocabulary.decisions.find(candidate => sameName(candidate.name, decisionName))

        return [...(last === 'is' ? words(['not'], details.negation) : []), ...words(decision?.values ?? [], details.value)]
    }

    if (last === 'remembered') {
        return words(vocabulary.memories, details.memory)
    }

    if (last === 'ending') {
        return words(vocabulary.endings, details.ending)
    }

    if (last === 'seen') {
        return words(['ending'], '')
    }

    if (last === undefined || last === 'and' || last === 'or' || last === 'not') {
        return [
            ...words(vocabulary.decisions.map(decision => decision.name), details.decision),
            ...(last === 'not' ? [] : counterWords(vocabulary, details)),
            ...words(['remembered', 'seen ending'], details.memoryOrEnding),
            ...(last === 'not' ? [] : words(['not'], details.negation)),
        ]
    }
    const connective = Math.max(lowerWords.lastIndexOf('and'), lowerWords.lastIndexOf('or'))

    if ([...vocabulary.counters, ...vocabulary.foeCounters ?? []].some(counter => sameName(counter, previousWords.slice(connective + 1).join(' ')))) {
        return words(['>=', '<=', '>', '<', 'is'], details.comparison)
    }
    return words(['is', 'and', 'or'], '')
}

export function completion(from: number, items: Completion['items']): Completion | null {
    return items.length === 0 ? null : { from, items: items.slice(0, MAXIMUM_ITEMS) }
}

export function startsWith(candidate: string, query: string): boolean {
    return candidate.toLowerCase().startsWith(query.toLowerCase())
}

export function sameName(first: string, second: string): boolean {
    return first.trim().toLowerCase() === second.trim().toLowerCase()
}

