import {
    ANIMATIONS_BY_DIRECTIVE,
    BARE_DIRECTIVE_NAMES,
    CHARACTER_DIRECTIVE_NAMES,
    CONTROL_DIRECTIVE_NAMES,
    DIRECTIVE_ALIASES,
    GAUGE_COLORS,
    importText,
    MARK_DIRECTIVE,
    markNamed,
    REFUSED_DIRECTIVE_NAMES,
    SHOWN_DIRECTIVES,
    STAGE_KEYWORDS,
    type ChapterDocument,
    type PageLayout,
    type ProjectDocument,
} from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { directiveMessage } from '../i18n/directiveMessages'
import { problemMessage } from '../i18n/problemSentences'
import { type Messages, messagesIn } from '../i18n/messages'

/**
 * The text of a page as the editor shows it: plain text where tags (`[enter: Marie]`) are drawn as
 * chips. The text stays the source: these functions find the tags in it, judge them, and suggest
 * what to type in them.
 */

/** A tag, brackets included: `end` is the index after `]`. */
export interface TagRange {
    start: number
    end: number
    content: string
}

export type TagKind = 'stage' | 'character' | 'control' | 'pause'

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

const TAG_PATTERN = /\[([^[\]\n]*)\]/g
const MAXIMUM_ITEMS = 8

/** Directives completion leaves out: other spellings of offered ones, and those the import refuses. */
const HIDDEN_DIRECTIVES: ReadonlySet<string> = new Set([...Object.keys(DIRECTIVE_ALIASES), ...REFUSED_DIRECTIVE_NAMES])

export function vocabularyOf(project: ProjectDocument, scenes: readonly ChapterDocument[]): TagVocabulary {
    return {
        characters: project.characters.map(character => ({
            name: character.name,
            expressions: character.expressions.map(expression => expression.name),
        })),
        backgrounds: project.backgrounds.map(background => background.name),
        music: project.music.map(track => track.name),
        sounds: project.sounds.map(sound => sound.name),
        illustrations: project.illustrations.map(illustration => illustration.name),
        videos: project.videos.map(video => video.name),
        positions: project.positions.map(position => position.name),
        decisions: project.decisions.map(decision => ({ name: decision.name, values: decision.values.map(value => value.name) })),
        counters: project.counters.map(counter => counter.name),
        endings: project.endings.map(ending => ending.name),
        memories: project.memories.map(memory => memory.name),
        scenes: scenes.map(scene => scene.title ?? ''),
        dungeons: (project.dungeons ?? []).map(dungeon => dungeon.name),
        styles: project.styles.map(style => style.name),
    }
}

export function tagsIn(text: string): TagRange[] {
    return [...text.matchAll(TAG_PATTERN)].map(match => ({ start: match.index, end: match.index + match[0].length, content: match[1] ?? '' }))
}

/** The tag just before the caret, which Backspace removes whole. */
export function tagEndingAt(text: string, position: number): TagRange | null {
    return tagsIn(text).find(tag => tag.end === position) ?? null
}

/** The tag just after the caret, which Delete removes whole. */
export function tagStartingAt(text: string, position: number): TagRange | null {
    return tagsIn(text).find(tag => tag.start === position) ?? null
}

/**
 * A block's text, `[if: …]` … `[end]`, with a new `[else if: ]` branch to complete: before its own
 * `[else]`, which stays last, or else before its `[end]`. Blocks inside it are passed over.
 */
export function withNewBranch(blockText: string): string {
    const lines = blockText.split('\n')
    let depth = 0
    let elseLine = -1

    lines.forEach((line, index) => {
        const tags = tagsIn(line.trim())
        const onlyTag = tags.length === 1 ? tags[0] : undefined
        const name = onlyTag !== undefined && onlyTag.start === 0 && onlyTag.end === line.trim().length ? directiveName(onlyTag.content) : null

        if (name === 'if' || name === 'loop') {
            depth++
        } else if (name === 'end') {
            depth--
        } else if (name === 'else' && depth === 1) {
            elseLine = index
        }
    })
    const at = elseLine === -1 ? lines.length - 1 : elseLine

    return [...lines.slice(0, at), '[else if: ]', '', ...lines.slice(at)].join('\n')
}

export function tagKind(content: string): TagKind {
    const name = directiveName(content)

    if (CONTROL_DIRECTIVE_NAMES.has(name)) {
        return 'control'
    }

    if (name === 'wait') {
        return 'pause'
    }
    return STAGE_KEYWORDS.includes(name) && !CHARACTER_DIRECTIVE_NAMES.has(name) ? 'stage' : 'character'
}

/**
 * What the import would say about the tag alone, worded for the writer. Null when it reads well.
 * Control tags are judged with their lines around them, in the list of problems.
 */
export function tagProblem(content: string, vocabulary: TagVocabulary, layout: PageLayout, locale: Locale): string | null {
    if (tagKind(content) === 'control') {
        return null
    }
    // A style marker needs words after it, as in the text it belongs to.
    const isStyleMarker = directiveName(content) === 'style' && !content.includes('=')
    const result = importText(isStyleMarker ? `[${content}]…` : `[${content}]`, {
        layout,
        locale: 'en',
        knownCharacterNames: vocabulary.characters.map(character => character.name),
        knownPositionNames: vocabulary.positions,
    })
    const problem = result.problems[0]

    return problem === undefined ? null : problemMessage(problem, locale)
}

/** Suggestions for what is being typed inside an open tag, the caret being at `caret`, described in `locale`. */
export function completionAt(text: string, caret: number, vocabulary: TagVocabulary, locale: Locale): Completion | null {
    const messages = messagesIn(locale).tagText
    const lineStart = text.lastIndexOf('\n', caret - 1) + 1
    const open = text.lastIndexOf('[', caret - 1)

    if (open < lineStart || text.slice(open, caret).includes(']')) {
        return null
    }
    const inside = text.slice(open + 1, caret)
    const colon = inside.indexOf(':')

    if (colon === -1) {
        return directiveCompletion(inside.trimStart(), caret, vocabulary, messages)
    }
    const argument = tagArgument(inside.slice(0, colon).trim().toLowerCase(), inside.slice(colon + 1), caret, vocabulary, messages.details)
    const completer = ARGUMENT_COMPLETERS.get(argument.name) ?? expressionCompletion

    return completer(argument)
}

/** The directives completion offers: core's, but for those of `HIDDEN_DIRECTIVES`. */
export const OFFERED_DIRECTIVES: readonly string[] = [...STAGE_KEYWORDS, ...CONTROL_DIRECTIVE_NAMES].filter(directive => !HIDDEN_DIRECTIVES.has(directive))

/** What `directive` does, from whichever group of messages describes it. */
function directiveDescription(directive: string, messages: Messages['tagText']): string | undefined {
    return directiveMessage(messages.stageDirectives, directive) ?? directiveMessage(messages.controlDirectives, directive)
}

/** What choosing a directive types: `]` closes a bare one, `at` waits for its mark, any other for what follows its colon. */
function directiveInsert(directive: string): string {
    return BARE_DIRECTIVE_NAMES.has(directive) ? `${directive}]` : directive === MARK_DIRECTIVE ? `${directive} ` : `${directive}: `
}

/** The directives and the characters whose names start with `query`, typed just after `[`. */
function directiveCompletion(query: string, caret: number, vocabulary: TagVocabulary, messages: Messages['tagText']): Completion | null {
    const directives = [
        ...OFFERED_DIRECTIVES.map(directive => ({
            label: directive,
            insert: directiveInsert(directive),
            detail: directiveDescription(directive, messages) ?? '',
        })),
        ...vocabulary.characters.map(character => ({
            label: character.name,
            insert: `${character.name}: `,
            detail: messages.details.characterExpression,
        })),
    ]

    return completion(caret - query.length, directives.filter(item => startsWith(item.label, query)))
}

type TagDetails = Messages['tagText']['details']

/** What is typed after a directive's colon, up to the caret. */
interface TagArgument {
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

function tagArgument(name: string, text: string, caret: number, vocabulary: TagVocabulary, details: TagDetails): TagArgument {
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

type ArgumentCompleter = (argument: TagArgument) => Completion | null

/** The items the whole argument so far starts, to replace it. */
function completingArgument(argument: TagArgument, items: Completion['items']): Completion | null {
    return completion(argument.wholeFrom, items.filter(item => startsWith(item.label, argument.whole)))
}

/** The items the word being typed starts, to replace that word. */
function completingWord(argument: TagArgument, items: Completion['items']): Completion | null {
    return completion(argument.wordFrom, items.filter(item => startsWith(item.label, argument.lastWord)))
}

/** A directive that takes one name, all it takes: choosing one closes the tag. */
function closingName(candidates: (vocabulary: TagVocabulary) => readonly string[], detail: keyof TagDetails): ArgumentCompleter {
    return argument => completingArgument(argument, closing(candidates(argument.vocabulary), argument.details[detail]))
}

/** A directive that takes words among `candidates`, one after another. */
function nextWord(candidates: readonly string[], detail: keyof TagDetails): ArgumentCompleter {
    return argument => completingWord(argument, words(candidates, argument.details[detail]))
}

/** The words that show a choice as a street, offered as one: `[choice: Visit as a street of shopfront]`. */
const AS_A_STREET = 'as a street of'

/**
 * The decision first, which may close the tag. After it, `below` or `as a street of` and a character, whose pictures
 * are the buildings, which closes it; after a comma, `buttons stay`, which closes it too:
 * `[choice: Action below, buttons stay]`.
 */
function choiceCompletion(argument: TagArgument): Completion | null {
    const decisions = closingName(vocabulary => vocabulary.decisions.map(decision => decision.name), 'decision')(argument)
    const { previousWords, details, vocabulary } = argument
    const lowerCaseWords = previousWords.map(word => word.toLowerCase())

    if (decisions !== null || previousWords.length === 0) {
        return decisions
    }

    if (previousWords.at(-1)?.endsWith(',') === true) {
        return completingWord(argument, closing(['buttons stay'], details.buttonsStay))
    }

    const picture = /\sstreet\s+of\s+([^,]*)$/i.exec(argument.text)?.[1]

    if (picture !== undefined) {
        const characters = closing(vocabulary.characters.map(character => character.name), details.character)

        return completion(argument.caret - picture.length, characters.filter(item => startsWith(item.label, picture)))
    }

    if (lowerCaseWords.includes('below') || lowerCaseWords.includes('street') || ['as', 'a'].includes(lowerCaseWords.at(-1) ?? '')) {
        return null
    }
    return completingWord(argument, [...words(['below'], details.below), ...words([AS_A_STREET], details.street)])
}

/** The counter comes first. After its maximum come where the bar stands and how it looks. There is nothing to suggest in the label. */
function gaugeCompletion(argument: TagArgument): Completion | null {
    const { text, details, vocabulary } = argument

    if (text.includes('=')) {
        return null
    }

    if (!text.includes('/')) {
        // A counter, or once one is named, none to take its bar away.
        return argument.previousWords.length > 0
            ? completingWord(argument, closing(['none'], details.gauge))
            : completingArgument(argument, [...words(vocabulary.counters, details.counter), ...closing(['none'], details.gauge)])
    }
    const afterSlash = text.slice(text.indexOf('/') + 1)

    return /^\s*\S+\s/.test(afterSlash) ? gaugeLookCompletion(argument) : gaugeMaximumCompletion(argument, afterSlash)
}

/** The gauge's maximum: a counter in braces. */
function gaugeMaximumCompletion(argument: TagArgument, afterSlash: string): Completion | null {
    const typed = /^\s*\{([^{}]*)$/.exec(afterSlash)?.[1]

    return typed === undefined
        ? null
        : completion(
            argument.caret - typed.length,
            argument.vocabulary.counters
                .map(counter => ({ label: counter, insert: `${counter}} `, detail: argument.details.counter }))
                .filter(item => startsWith(item.label, typed)),
        )
}

/** After the gauge's maximum, a corner, a colour and numbers, each once, never two words that cannot go together. */
function gaugeLookCompletion(argument: TagArgument): Completion | null {
    const said = new Set(argument.previousWords.map(word => word.toLowerCase()))
    const taken = (group: readonly string[]) => group.some(word => said.has(word))
    const offered = [
        ...(taken(['top', 'bottom']) ? [] : ['top', 'bottom']),
        ...(taken(['left', 'right']) ? [] : ['left', 'right']),
        ...(said.has('numbers') ? [] : ['numbers']),
        ...(taken(GAUGE_COLORS) ? [] : GAUGE_COLORS),
    ]

    return completingWord(argument, words(offered, argument.details.gauge))
}

/**
 * Names listed with commas: what follows the last comma is the name being typed. Only a counter can
 * be zero: a decision shows while it holds something anyway, the endings once one is reached.
 */
function shownCompletion(argument: TagArgument): Completion | null {
    const { text, vocabulary } = argument
    const listed = text.slice(text.lastIndexOf(',') + 1).trimStart()
    const names = SHOWN_DIRECTIVES[argument.name] === 'whileNotZero'
        ? vocabulary.counters
        : [...vocabulary.decisions.map(decision => decision.name), ...vocabulary.counters, 'endings reached']

    return completion(argument.caret - listed.length, closing(names, argument.details.decision).filter(item => startsWith(item.label, listed)))
}

/** A decision, or for `set` a counter, then after `=` one of the decision's values. */
function setCompletion(argument: TagArgument): Completion | null {
    const { text, vocabulary, details } = argument
    const equals = text.indexOf('=')

    if (equals === -1) {
        const counters = argument.name === 'set' ? words(vocabulary.counters, details.counter) : []

        return completingArgument(argument, [...words(vocabulary.decisions.map(decision => decision.name), details.decision), ...counters])
    }
    const decision = vocabulary.decisions.find(candidate => sameName(candidate.name, text.slice(0, equals).trim()))

    return completingWord(argument, closing(decision?.values ?? [], details.value))
}

function conditionCompletion(argument: TagArgument): Completion | null {
    return completingWord(argument, conditionWords(argument.previousWords, argument.vocabulary, argument.details))
}

/** A character first, then where and how it enters, moves or leaves. */
function characterMoveCompletion(directive: keyof typeof ANIMATIONS_BY_DIRECTIVE): ArgumentCompleter {
    const isEntering = directive === 'enter'
    const isLeaving = directive === 'exit'

    return argument => {
        const { previousWords, vocabulary, details } = argument

        if (previousWords.length === 0) {
            return completingWord(argument, words(vocabulary.characters.map(character => character.name), details.character))
        }
        const character = vocabulary.characters.find(
            candidate => sameName(candidate.name, previousWords.join(' ')) || sameName(candidate.name, previousWords[0] ?? ''),
        )

        return completingWord(argument, [
            ...(isLeaving ? [] : words(vocabulary.positions, details.position)),
            ...(isEntering ? words(['facing-left', 'facing-right'], details.facing) : []),
            ...(isLeaving ? [] : words(['near', 'far'], details.depth)),
            ...(isEntering ? words(character?.expressions ?? [], details.expression) : []),
            ...words(ANIMATIONS_BY_DIRECTIVE[directive], details.animation),
            ...words(['wait'], details.textWaits),
        ])
    }
}

/** A tag named after a character, `[Marie: smile]`: one of its pictures, then `flip` to turn it over, `[card1: {Drawn} flip]`. */
function expressionCompletion(argument: TagArgument): Completion | null {
    const { name, previousWords, details } = argument
    const expressions = argument.vocabulary.characters.find(candidate => sameName(candidate.name, name))?.expressions ?? []

    if (previousWords.length > 0 && !expressions.some(expression => startsWith(expression, argument.whole))) {
        const afterFlip = previousWords.at(-1)?.toLowerCase() === 'flip'

        return completingWord(argument, afterFlip ? closing(['wait'], details.textWaits) : closing(['flip'], details.turnOver))
    }
    return completingArgument(argument, closing(expressions, details.expression))
}

/** The characters' names, as words that go on or that close the tag. */
function characterNames(argument: TagArgument): readonly string[] {
    return argument.vocabulary.characters.map(character => character.name)
}

/** An effect's words, then `on` and the character it is aimed at, which closes the tag. */
function aimedEffectCompletion(effectWords: readonly string[], detail: keyof TagDetails): ArgumentCompleter {
    return argument => argument.previousWords.at(-1)?.toLowerCase() === 'on'
        ? completingWord(argument, closing(characterNames(argument), argument.details.character))
        : completingWord(argument, [...words(effectWords, argument.details[detail]), ...words(['on'], argument.details.aimed)])
}

/** The party's members, one after another: each a character, or `none` alone. */
function partyCompletion(argument: TagArgument): Completion | null {
    const names = words(characterNames(argument), argument.details.character)

    return completingWord(argument, argument.text.trim() === '' ? [...names, ...closing(['none'], argument.details.character)] : names)
}

/** A frame's or an overlay's picture, or `none`, then `on` (or `behind`), then the character, which closes the tag. */
function layeredCompletion(places: readonly string[]): ArgumentCompleter {
    return argument => {
        const { previousWords, details } = argument

        if (previousWords.some(word => places.includes(word.toLowerCase()))) {
            return completingWord(argument, closing(characterNames(argument), details.character))
        }
        return previousWords.length === 0
            ? completingWord(argument, words([...characterNames(argument), 'none'], details.picture))
            : completingWord(argument, words(places, details.layerPlace))
    }
}

/** A list, `=`, then `places of` and a list, then the order, which closes the tag. */
function sortCompletion(argument: TagArgument): Completion | null {
    const afterEquals = argument.text.includes('=') ? argument.text.slice(argument.text.indexOf('=') + 1) : null

    if (afterEquals === null) {
        return null
    }
    return /places\s+of\s+\S+\s/i.test(afterEquals)
        ? completingWord(argument, closing(['highest first', 'lowest first'], argument.details.sortOrder))
        : /^\s*\S*$/.test(afterEquals) ? completingWord(argument, words(['places of'], argument.details.sortPlaces)) : null
}

/** What each directive suggests after its colon. A name not listed is a character's, for its pictures. */
const ARGUMENT_COMPLETERS = new Map<string, ArgumentCompleter>([
    ['bg', closingName(vocabulary => vocabulary.backgrounds, 'background')],
    ['background', closingName(vocabulary => vocabulary.backgrounds, 'background')],
    ['music', closingName(vocabulary => [...vocabulary.music, 'stop'], 'music')],
    ['video', closingName(vocabulary => vocabulary.videos, 'video')],
    ['sound', closingName(vocabulary => vocabulary.sounds, 'sound')],
    ['voice', closingName(vocabulary => vocabulary.sounds, 'sound')],
    ['transition', nextWord(['fade', 'black', 'white'], 'transition')],
    ['shake', aimedEffectCompletion(['strong'], 'shake')],
    ['flash', aimedEffectCompletion(['white', 'red', 'black'], 'colour')],
    ['party', partyCompletion],
    ['frame', layeredCompletion(['on'])],
    ['overlay', layeredCompletion(['on', 'behind'])],
    ['sort', sortCompletion],
    ['fade out', nextWord(['black', 'white'], 'colour')],
    ['illustration', closingName(vocabulary => [...vocabulary.illustrations, 'none'], 'illustration')],
    ['cg', closingName(vocabulary => [...vocabulary.illustrations, 'none'], 'illustration')],
    ['text', closingName(() => ['full', 'box'], 'text')],
    ['style', closingName(vocabulary => [...vocabulary.styles, 'none', 'italic', 'bold'], 'style')],
    ['tint', closingName(() => ['sepia', 'night', 'grey', 'none'], 'tint')],
    ['ending', closingName(vocabulary => vocabulary.endings, 'ending')],
    ['play', closingName(vocabulary => vocabulary.scenes, 'scene')],
    ['walk', closingName(vocabulary => vocabulary.dungeons ?? [], 'dungeon')],
    ['remember', closingName(vocabulary => vocabulary.memories, 'memory')],
    ['forget', closingName(vocabulary => vocabulary.memories, 'memory')],
    ['choice', choiceCompletion],
    ['add', argument => completingArgument(argument, words(argument.vocabulary.counters, argument.details.counter))],
    ['gauge', gaugeCompletion],
    ['shown', shownCompletion],
    ['shown after an ending', shownCompletion],
    ['shown while not zero', shownCompletion],
    ['set', setCompletion],
    ['unset', setCompletion],
    ['if', conditionCompletion],
    ['else if', conditionCompletion],
    ['only if', conditionCompletion],
    ['enter', characterMoveCompletion('enter')],
    ['exit', characterMoveCompletion('exit')],
    ['move', characterMoveCompletion('move')],
])

/** Names that are all the directive takes: choosing one closes the tag. */
function closing(candidates: readonly string[], detail: string): Completion['items'] {
    return candidates.map(candidate => ({ label: candidate, insert: `${candidate}]`, detail }))
}

/** Words in the middle of a tag: the space that follows comes with them, to go on typing. */
function words(candidates: readonly string[], detail: string): Completion['items'] {
    return candidates.map(candidate => ({ label: candidate, insert: `${candidate} `, detail }))
}

/**
 * What may follow in a condition:
 * - a decision, then `is`, then one of its values;
 * - a counter, then a comparison;
 * - a memory or an ending.
 */
function conditionWords(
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
            ...(last === 'not' ? [] : words(vocabulary.counters, details.counter)),
            ...words(['remembered', 'seen ending'], details.memoryOrEnding),
            ...(last === 'not' ? [] : words(['not'], details.negation)),
        ]
    }
    const connective = Math.max(lowerWords.lastIndexOf('and'), lowerWords.lastIndexOf('or'))

    if (vocabulary.counters.some(counter => sameName(counter, previousWords.slice(connective + 1).join(' ')))) {
        return words(['>=', '<=', '>', '<', 'is'], details.comparison)
    }
    return words(['is', 'and', 'or'], '')
}

function completion(from: number, items: Completion['items']): Completion | null {
    return items.length === 0 ? null : { from, items: items.slice(0, MAXIMUM_ITEMS) }
}

/** The directive a tag names, in lower case: `at R` names `at`, the mark coming before the colon. */
function directiveName(content: string): string {
    const colon = content.indexOf(':')
    const name = colon === -1 ? content : content.slice(0, colon)

    return markNamed(name) === null ? name.trim().replace(/\s+/g, ' ').toLowerCase() : MARK_DIRECTIVE
}

function startsWith(candidate: string, query: string): boolean {
    return candidate.toLowerCase().startsWith(query.toLowerCase())
}

function sameName(first: string, second: string): boolean {
    return first.trim().toLowerCase() === second.trim().toLowerCase()
}

