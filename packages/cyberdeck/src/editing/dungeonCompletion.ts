import { DUNGEON_SOUND_DIRECTIVES, GAUGE_PLACES, MAXIMUM_SIGHT, sightPhrase, WALK_FACINGS } from '@cyberdeck/core'
import {
    closing,
    completingArgument,
    completingWord,
    conditionWords,
    sameName,
    startsWith,
    tagArgument,
    words,
    type ArgumentCompleter,
    type Completion,
    type TagArgument,
} from './completionItems'

/**
 * Completion in the sentences of a dungeon, which are phrases between commas: `[dungeon: Undercroft, walls of stone]`,
 * `[at R: play Rats, once]`, `[every step: add Steps, play Wandering foe, only if Danger is 1]`; and in the tags a scene
 * moves the party with.
 */

/** The phrase being typed: what follows the last comma, as an argument of its own. */
function phraseTyped(argument: TagArgument): TagArgument {
    const phrase = argument.text.slice(argument.text.lastIndexOf(',') + 1)

    return tagArgument(argument.name, phrase, argument.caret, argument.vocabulary, argument.details)
}

/** What follows a phrase's first words, `play ` or `only if `, as an argument of its own. Null while they are not all typed. */
function afterWords(phrase: TagArgument, pattern: RegExp): TagArgument | null {
    const typed = pattern.exec(phrase.whole)?.[1]

    return typed === undefined ? null : tagArgument(phrase.name, typed, phrase.caret, phrase.vocabulary, phrase.details)
}

/** Names that may come after a phrase's first words: the one being typed is replaced whole. */
function namesAfter(phrase: TagArgument | null, names: readonly string[], detail: string): Completion | null {
    return phrase === null ? null : completingArgument(phrase, words(names, detail))
}

/** A condition after `only if ` or `locked until `. */
function conditionAfter(phrase: TagArgument | null): Completion | null {
    return phrase === null ? null : completingWord(phrase, conditionWords(phrase.previousWords, phrase.vocabulary, phrase.details))
}

/** How a phrase goes on once its first words are typed, by those words: null when they are not the phrase's. */
type PhraseGoesOn = (phrase: TagArgument) => Completion | null

const PLAYED: readonly PhraseGoesOn[] = [
    phrase => namesAfter(afterWords(phrase, /^play\s+(.*)$/i), phrase.vocabulary.scenes, phrase.details.scene),
    phrase => conditionAfter(afterWords(phrase, /^only\s+if\s+(.*)$/i)),
]

const MARK_GOES_ON: readonly PhraseGoesOn[] = [
    ...PLAYED,
    phrase => namesAfter(afterWords(phrase, /^show\s+(.*)$/i), phrase.vocabulary.characters.map(character => character.name), phrase.details.character),
    phrase => conditionAfter(afterWords(phrase, /^locked\s+until\s+(.*)$/i)),
]

const EVERY_STEP_GOES_ON: readonly PhraseGoesOn[] = [
    ...PLAYED,
    phrase => namesAfter(afterWords(phrase, /^add\s+(.*)$/i), phrase.vocabulary.counters, phrase.details.counter),
    phrase => {
        const named = afterWords(phrase, /^set\s+([^=]*)$/i)
        const decisions = phrase.vocabulary.decisions.map(decision => decision.name)

        return named === null ? null : completingArgument(named, [
            ...words(phrase.vocabulary.counters, phrase.details.counter),
            ...words(decisions, phrase.details.decision),
        ])
    },
]

const SIGHTS = Array.from({ length: MAXIMUM_SIGHT }, (_unused, index) => sightPhrase(index + 1))

const DUNGEON_GOES_ON: readonly PhraseGoesOn[] = [
    phrase => {
        const characters = phrase.vocabulary.characters.map(character => character.name)

        return namesAfter(afterWords(phrase, /^walls\s+of\s+(.*)$/i), characters, phrase.details.wallSet)
    },
    phrase => {
        const sights = [...SIGHTS, ...phrase.vocabulary.counters.map(counter => `{${counter}} squares`)]

        return namesAfter(afterWords(phrase, /^seeing\s+(.*)$/i), sights, phrase.details.sight)
    },
    phrase => namesAfter(afterWords(phrase, /^map\s+(.*)$/i), GAUGE_PLACES, phrase.details.corner),
]

/** A sentence of phrases between commas: each phrase's first words, then what each takes after them. */
function phrasesCompletion(
    starters: readonly string[],
    goesOn: readonly PhraseGoesOn[],
    detail: 'markPhrase' | 'stepPhrase' | 'dungeonPhrase',
): ArgumentCompleter {
    return argument => {
        const phrase = phraseTyped(argument)

        for (const next of goesOn) {
            const completed = next(phrase)

            if (completed !== null) {
                return completed
            }
        }
        return completingArgument(phrase, words(starters, argument.details[detail]))
    }
}

/** `[dungeon: Undercroft, …]`: its name first, with nothing to suggest, then its phrases after a comma. */
const dungeonCompletion: ArgumentCompleter = argument =>
    argument.text.includes(',') ? phrasesCompletion(['walls of', 'seeing', 'map', 'named'], DUNGEON_GOES_ON, 'dungeonPhrase')(argument) : null

/**
 * `[place party: Undercroft 6,2 facing west]`: a dungeon, then once its square is typed, `facing` and a way to face,
 * which closes the tag.
 */
function placePartyCompletion(argument: TagArgument): Completion | null {
    const { whole, previousWords, vocabulary, details } = argument
    const isSquareTyped = previousWords.some(word => /^\d+,\d+$/.test(word))

    if (previousWords.at(-1)?.toLowerCase() === 'facing') {
        return completingWord(argument, closing(WALK_FACINGS, details.facing))
    }

    if (isSquareTyped) {
        return completingWord(argument, words(['facing'], details.facing))
    }
    const dungeons = vocabulary.dungeons ?? []

    return dungeons.some(dungeon => startsWith(whole, `${dungeon} `)) ? null : completingArgument(argument, words(dungeons, details.dungeon))
}

/**
 * `[walk: Undercroft from S facing north, menu Camp]`: a dungeon, which closes the tag; after a comma, `menu`, then one of
 * the scenes, which closes it.
 */
function walkCompletion(argument: TagArgument): Completion | null {
    const phrase = phraseTyped(argument)
    const menuScene = afterWords(phrase, /^\s*menu\s+(.*)$/i)

    if (menuScene !== null) {
        return completingArgument(menuScene, closing(argument.vocabulary.scenes, argument.details.scene))
    }

    if (argument.text.includes(',')) {
        return completingArgument(phrase, words(['menu'], argument.details.walkMenu))
    }
    return completingArgument(argument, closing(argument.vocabulary.dungeons ?? [], argument.details.dungeon))
}

/** `[stop walking: Fled]`: the values the dungeons' decisions already take, any of which closes the tag. */
function stopWalkingCompletion(argument: TagArgument): Completion | null {
    const dungeons = argument.vocabulary.dungeons ?? []
    const values = argument.vocabulary.decisions
        .filter(decision => dungeons.some(dungeon => sameName(dungeon, decision.name)))
        .flatMap(decision => decision.values)

    return completingArgument(argument, closing([...new Set(values)], argument.details.value))
}

/** `[observe: otherwise "Nothing here."]`: `otherwise`, then the line, which nothing suggests. */
const observeCompletion: ArgumentCompleter = argument =>
    argument.previousWords.length === 0 ? completingArgument(argument, words(['otherwise'], argument.details.observeOtherwise)) : null

/** A dungeon's sound, `[step sound: footstep]`: one of the project's sounds closes the tag. */
const soundCompletion: ArgumentCompleter = argument => completingArgument(argument, closing(argument.vocabulary.sounds, argument.details.sound))

/** What each dungeon sentence, and each tag moving the party, suggests after its colon. */
export const DUNGEON_COMPLETERS: readonly (readonly [string, ArgumentCompleter])[] = [
    ['dungeon', dungeonCompletion],
    [
        'at',
        phrasesCompletion(
            ['play', 'once', 'only if', 'door', 'locked until', 'way out =', 'show', 'shown on the map', 'named', 'when observed', 'also when observed'],
            MARK_GOES_ON,
            'markPhrase',
        ),
    ],
    ['every step', phrasesCompletion(['add', 'set', 'play', 'only if'], EVERY_STEP_GOES_ON, 'stepPhrase')],
    ...Object.values(DUNGEON_SOUND_DIRECTIVES).map(directive => [directive, soundCompletion] as const),
    ['stop walking', stopWalkingCompletion],
    ['place party', placePartyCompletion],
    ['observe', observeCompletion],
    ['walk', walkCompletion],
]

