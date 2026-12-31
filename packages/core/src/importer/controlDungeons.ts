import { isMarkLetter } from '../format/dungeons'
import { MAXIMUM_PLACE_NAME_LENGTH } from '../format/placeNames'
import { GAUGE_PLACES, WALK_FACINGS } from '../format/storyFormat'
import { normalizeName } from '../format/names'
import { isOneOf } from '../shared/isOneOf'
import { subjectOf, type ControlContext, type ControlHandler, type WrittenControl } from './controlContext'
import { MAXIMUM_SIGHT } from '../format/wallSets'
import { valueNamedIn } from '../format/valueTags'
import type { Condition, DungeonDeclaration, ImportProblemCode, MarkSentence } from './importTypes'
import { asInTags, MARK_DIRECTIVE, readCondition } from './readControl'

/** What a dungeon's sentence says after its name, as its phrases are read one after another. */
type DungeonParts = Pick<DungeonDeclaration, 'wallSet' | 'sight' | 'mapCorner' | 'named'>

/**
 * Each phrase after a dungeon's name, by its first words, each at most once. A phrase that matches but does not read
 * is reported with its `problem` and the words matched, else as a phrase not read.
 */
const DUNGEON_PHRASES: readonly (SentencePhrase<DungeonParts> & { problem?: ImportProblemCode })[] = [
    { pattern: /^walls\s+of\s+(\S.*)$/i, read: (wallSet, parts) => parts.wallSet === undefined ? { ...parts, wallSet } : null },
    {
        pattern: /^seeing\s+(.+?)\s+squares?$/i,
        read: (said, parts) => {
            const counter = valueNamedIn(said)
            const squares = Number(said)
            const isNumber = /^\d+$/.test(said) && squares >= 1 && squares <= MAXIMUM_SIGHT

            return parts.sight !== undefined || (counter === null && !isNumber) ? null : { ...parts, sight: counter ?? squares }
        },
    },
    {
        pattern: /^map\s+(\S.*)$/i,
        read: (words, parts) => {
            const mapCorner = GAUGE_PLACES.find(place => place === words.toLowerCase())

            return parts.mapCorner !== undefined || mapCorner === undefined ? null : { ...parts, mapCorner }
        },
        problem: 'invalidMapCorner',
    },
    { pattern: /^named\s+(\S.*)$/i, read: (named, parts) => parts.named === undefined ? { ...parts, named } : null },
]

/**
 * `[dungeon: Undercroft, walls of stone, seeing {Candle} squares, map top right, named The old undercroft]`: the lines
 * after it, up to `[end]`, are its map; after its name, its wall set, how far the party sees, the corner of the stage
 * where a small map shows during a walk, and the place's name players read. A phrase that does not read is reported,
 * the dungeon kept without it.
 */
function declareDungeon({ directive, text, line }: WrittenControl, context: ControlContext) {
    const [written = '', ...phrases] = sentencePhrases(directive.written ?? text)
    const name = asInTags(written)

    if (name === '') {
        context.addProblem('error', 'invalidDungeon', line)
        return
    }
    let parts: DungeonParts = {}

    for (const phrase of phrases) {
        const matched = matchPhrase(phrase, DUNGEON_PHRASES)
        const read = matched === null ? null : matched.reader.read(matched.said, parts)

        if (read === null) {
            const problem = matched?.reader.problem

            context.addProblem('error', problem ?? 'invalidDungeonPhrase', line, problem === undefined || matched === null ? phrase : matched.said)
        }
        parts = read ?? parts
    }
    warnOfLongPlaceName(parts.named, line, context)
    const dungeon = { sourceLine: line, name, rows: [], marks: [], views: [], ...parts }

    context.result.dungeons = [...context.result.dungeons ?? [], dungeon]
    context.openDungeon(dungeon)
}

/** A place's name longer than the panel over the message box shows whole is reported, and kept. */
function warnOfLongPlaceName(named: string | undefined, line: number, context: ControlContext) {
    if (named !== undefined && named.length > MAXIMUM_PLACE_NAME_LENGTH) {
        context.addProblem('warning', 'placeNameTooLong', line, named)
    }
}

/** What a mark holds so far, as its phrases are read one after another. */
type MarkParts = Omit<MarkSentence, 'sourceLine' | 'letter'>

/** A phrase of a sentence: the part it fills in, or null when the phrase does not read. */
type PhraseReader<Parts> = (said: string, parts: Parts) => Parts | null

/** A phrase a sentence may hold, by its first words, each at most once. */
export interface SentencePhrase<Parts> {
    pattern: RegExp
    read: PhraseReader<Parts>
}

/** The phrases both a mark and `[every step]` may hold: what plays, and when. */
interface PlayedParts {
    play?: string
    line?: string
    condition?: Condition
}

/** `"Something has been gnawing the candles."`: a line between straight or curly quotation marks, or guillemets. */
const LINE_PATTERN = /^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/

/** The line between quotation marks, trimmed. Null when the text is not one. */
export function quotedLineIn(written: string): string | null {
    const quoted = LINE_PATTERN.exec(written.trim())

    return quoted === null ? null : (quoted[1] ?? quoted[2] ?? quoted[3] ?? '').trim()
}

/** What plays, and when: a scene, a line in place of one, and the condition both wait for. */
export function playedPhrases<Parts extends PlayedParts>(): SentencePhrase<Parts>[] {
    return [
        { pattern: /^play\s+(\S.*)$/i, read: (scene, parts) => parts.play === undefined ? { ...parts, play: scene } : null },
        {
            pattern: /^only\s+if\s+(\S.*)$/i,
            read: (condition, parts) => parts.condition === undefined ? { ...parts, condition: readCondition(condition) } : null,
        },
        {
            pattern: /^(.*)$/,
            read: (written, parts) => {
                const line = quotedLineIn(written) ?? ''

                return parts.line === undefined && line !== '' ? { ...parts, line } : null
            },
        },
    ]
}

/** Each phrase a mark's sentence may hold, by its first words, each at most once. */
const PHRASES: readonly SentencePhrase<MarkParts>[] = [
    { pattern: /^once$/i, read: (_said, parts) => parts.once === undefined ? { ...parts, once: true } : null },
    { pattern: /^door$/i, read: (_said, parts) => parts.door === undefined ? { ...parts, door: true } : null },
    {
        pattern: /^locked\s+until\s+(\S.*)$/i,
        read: (condition, parts) => parts.lockedUntil === undefined ? { ...parts, lockedUntil: readCondition(condition) } : null,
    },
    { pattern: /^way\s+out\s*=\s*(\S.*)$/i, read: (value, parts) => parts.wayOut === undefined ? { ...parts, wayOut: asInTags(value) } : null },
    { pattern: /^show(?:n\s+on\s+the\s+map$|\s+(\S.*)$)/i, read: (picture, parts) => readShown(picture, parts) },
    { pattern: /^named\s+(\S.*)$/i, read: (named, parts) => parts.named === undefined ? { ...parts, named } : null },
    { pattern: /^when\s+observed$/i, read: (_said, parts) => parts.observed === undefined ? { ...parts, observed: true } : null },
    { pattern: /^also\s+when\s+observed$/i, read: (_said, parts) => parts.alsoObserved === undefined ? { ...parts, alsoObserved: true } : null },
    ...playedPhrases<MarkParts>(),
]

/**
 * `show barrel` a picture standing in the square, `show Moth eggs only if Nursery is not Burnt` one standing there
 * while a condition holds, `show Wax drips on the floor` one lying flat on it, or, with nothing captured, `shown on the map`.
 */
function readShown(said: string, parts: MarkParts): MarkParts | null {
    if (said === '') {
        return parts.onMap === undefined ? { ...parts, onMap: true } : null
    }
    const onlyIf = /^(.*?\S)\s+only\s+if\s+(\S.*)$/i.exec(said)
    const picture = onlyIf?.[1] ?? said
    const condition = onlyIf?.[2]
    const lying = /^(.*?\S)\s+on\s+the\s+floor$/i.exec(picture)

    return parts.show !== undefined ? null : {
        ...parts,
        show: lying?.[1] ?? picture,
        ...(lying === null ? {} : { showOnFloor: true }),
        ...(condition === undefined ? {} : { showCondition: readCondition(condition) }),
    }
}

/** The quotation marks a line opens with, each with the one closing it. */
const CLOSING_QUOTES: ReadonlyMap<string, string> = new Map([['"', '"'], ['“', '”'], ['«', '»']])

/** A sentence's phrases, cut at the commas outside a line's quotation marks. */
function sentencePhrases(sentence: string): string[] {
    const phrases: string[] = []
    let phrase = ''
    let closing: string | null = null

    for (const character of sentence) {
        if (closing === null && character === ',') {
            phrases.push(phrase)
            phrase = ''
            continue
        }
        closing = closing === null ? CLOSING_QUOTES.get(character) ?? null : character === closing ? null : closing
        phrase += character
    }
    return [...phrases, phrase].map(written => written.trim().replace(/\s+/g, ' '))
}

/** The first reader whose first words a phrase starts with, and the words it reads, trimmed. Null when none matches. */
function matchPhrase<Reader extends { pattern: RegExp }>(phrase: string, readers: readonly Reader[]): { reader: Reader; said: string } | null {
    for (const reader of readers) {
        const match = reader.pattern.exec(phrase)

        if (match !== null) {
            return { reader, said: (match[1] ?? '').trim() }
        }
    }
    return null
}

/** The phrases of a sentence, read in order with the readers given. Null when one does not read. */
export function readPhrases<Parts>(sentence: string, readers: readonly SentencePhrase<Parts>[], start: Parts): Parts | null {
    let parts: Parts | null = start

    for (const phrase of sentencePhrases(sentence)) {
        const matched = matchPhrase(phrase, readers)

        parts = matched === null || parts === null ? null : matched.reader.read(matched.said, parts)
    }
    return parts
}

/** The line of a mark or of every step, cut into pages for the box of a walk. */
export function lineInPages({ line }: PlayedParts, context: ControlContext): { line?: string } {
    return line === undefined ? {} : { line: context.cutInPages(line, 'walk') }
}

/** Whether what plays goes together: a scene or a line, never both. */
export function playsTogether(parts: PlayedParts): boolean {
    return parts.play === undefined || parts.line === undefined
}

/** The phrases of a sentence, read in order. Null when one does not read, or when they do not go together. */
function readMarkParts(sentence: string): MarkParts | null {
    // `play Old carving when observed` reads as the phrases `play Old carving` and `when observed`, `also` going with the latter.
    const parts = readPhrases(sentence.replace(/(?:\s*,\s*|\s+)((?:also\s+)?when\s+observed)\s*(?=,|$)/gi, ', $1'), PHRASES, {})

    if (parts === null) {
        return null
    }
    const doesSomething = parts.play !== undefined || parts.line !== undefined || parts.door === true || parts.wayOut !== undefined
        || parts.show !== undefined || parts.onMap === true || parts.named !== undefined
    // `once` tells how often a scene or a line plays, and `locked until` when a door opens: neither stands alone.
    const isPlayed = parts.play !== undefined || parts.line !== undefined
    // `when observed` and `also when observed` tell when a scene or a line plays, one or the other, never a door's.
    const isObservable = (parts.observed === undefined && parts.alsoObserved === undefined)
        || (isPlayed && parts.door === undefined && (parts.observed === undefined || parts.alsoObserved === undefined))
    const goesTogether = (parts.once === undefined || isPlayed) && (parts.lockedUntil === undefined || parts.door === true) && playsTogether(parts)
        && isObservable

    return doesSomething && goesTogether ? parts : null
}

/** `[at R: play Rats in the wax, once]`: what the squares drawn with `R` hold, in the dungeon written last above. */
function describeMark({ directive, line }: WrittenControl, context: ControlContext) {
    const dungeon = context.result.dungeons?.at(-1)
    const sentence = directive.written ?? ''
    const written = directive.mark === undefined ? sentence : `${directive.mark}: ${sentence}`

    if (dungeon === undefined) {
        context.addProblem('error', 'markWithoutDungeon', line, subjectOf(written))
        return
    }
    const parts = directive.mark !== undefined && isMarkLetter(directive.mark) ? readMarkParts(sentence) : null

    if (parts === null || directive.mark === undefined) {
        context.addProblem('error', 'invalidMark', line, subjectOf(written))
        return
    }

    for (const condition of [parts.condition, parts.lockedUntil, parts.showCondition]) {
        if (condition?.type === 'invalid') {
            context.addProblem('error', 'invalidCondition', line, condition.text)
        }
    }
    warnOfLongPlaceName(parts.named, line, context)
    warnOfUnusedCondition(sentence, parts, line, context)
    dungeon.marks.push({ sourceLine: line, letter: directive.mark, ...parts, ...lineInPages(parts, context) })
}

/**
 * An `only if` between commas on a mark with no scene, line or way out for it to tell when they play is reported, and
 * kept: it changes nothing. Its subject is the condition as written, its suggestion the picture the mark shows, which
 * `show barrel only if …`, with no comma, would make stand only while the condition holds.
 */
function warnOfUnusedCondition(sentence: string, parts: MarkParts, line: number, context: ControlContext) {
    const governs = parts.play !== undefined || parts.line !== undefined || parts.wayOut !== undefined
    const written = sentencePhrases(sentence).map(phrase => /^only\s+if\s+(\S.*)$/i.exec(phrase)?.[1]).find(condition => condition !== undefined)

    if (!governs && written !== undefined) {
        context.addProblem('warning', 'markConditionUnused', line, written, parts.show)
    }
}

/** `, menu Camp` at the end of a walk: the scene its Menu button plays. */
const WALK_MENU = /,\s*menu\s+(\S.*)$/i

/**
 * `[walk: Undercroft from S facing north, menu Camp]` as written: the dungeon's name, then, when given, the letter the
 * party starts on and the way it faces, and the scene its Menu button plays. Null when it does not read.
 */
function readWalk(written: string): { dungeon: string; from?: { letter: string; facing?: string }; menu?: string } | null {
    const menuAt = WALK_MENU.exec(written)
    const walk = readWalkStart(menuAt === null ? written : written.slice(0, menuAt.index))
    const menu = menuAt?.[1]?.trim()

    return walk === null || menu === undefined ? walk : { ...walk, menu }
}

/** `Undercroft from S facing north` as written: the dungeon's name, then the letter the party starts on and the way it faces. */
function readWalkStart(written: string): { dungeon: string; from?: { letter: string; facing?: string } } | null {
    const fromAt = /^(.*\S)\s+from\s+(.*)$/i.exec(written.trim())

    if (fromAt === null) {
        const dungeon = written.trim()

        return dungeon === '' || /(^|\s)facing(\s|$)/i.test(dungeon) ? null : { dungeon }
    }
    const [, dungeon = '', start = ''] = fromAt
    const startParts = /^(\S+)(?:\s+facing\s+(\S+))?$/i.exec(start.trim())

    if (startParts === null) {
        return null
    }
    const [, letter = '', facing] = startParts

    return { dungeon, from: { letter, ...(facing === undefined ? {} : { facing }) } }
}

/** `[walk: Undercroft from S facing north, menu Camp]`: the party walks the dungeon. Facing north unless it says otherwise. */
function readWalkDirective({ directive, text, line }: WrittenControl, context: ControlContext) {
    const walk = readWalk(directive.written ?? text)

    if (walk === null) {
        context.addProblem('error', 'invalidWalk', line, subjectOf(text))
        return
    }
    const facing = walk.from?.facing?.toLowerCase() ?? 'north'

    if (!isOneOf(WALK_FACINGS, facing)) {
        context.addProblem('error', 'invalidFacing', line, walk.from?.facing)
        return
    }
    const from = walk.from === undefined ? {} : { from: { letter: walk.from.letter, facing } }

    context.addNodeAfterStage({ type: 'walk', sourceLine: line, dungeon: walk.dungeon, ...from, ...(walk.menu === undefined ? {} : { menu: walk.menu }) })
}

/** `Undercroft 4,2 facing north = cellar-door` as written: the dungeon, the square, the facing and the picture. Null when it does not read. */
function readView(written: string): { dungeon: string; square: string; facing: string; picture: string } | null {
    const parts = /^(.*\S)\s+(\d+)\s*,\s*(\d+)\s+facing\s+(\S+)\s*=\s*(\S.*)$/i.exec(written.trim())

    if (parts === null) {
        return null
    }
    const [, dungeon = '', column = '', row = '', facing = '', picture = ''] = parts

    return { dungeon, square: `${String(Number(column))},${String(Number(row))}`, facing, picture: picture.trim() }
}

/** `[view: Undercroft 4,2 facing north = cellar-door]`: the picture shown from a square of a dungeon drawn above, facing one way. */
function readViewDirective({ directive, text, line }: WrittenControl, context: ControlContext) {
    const view = readView(directive.written ?? text)

    if (view === null) {
        context.addProblem('error', 'invalidView', line, subjectOf(text))
        return
    }
    const dungeon = context.result.dungeons?.find(candidate => normalizeName(candidate.name) === normalizeName(view.dungeon))
    const facing = view.facing.toLowerCase()

    if (dungeon === undefined) {
        context.addProblem('error', 'unknownDungeon', line, view.dungeon)
        return
    }

    if (!isOneOf(WALK_FACINGS, facing)) {
        context.addProblem('error', 'invalidFacing', line, view.facing)
        return
    }
    dungeon.views.push({ sourceLine: line, square: view.square, facing, picture: view.picture })
}

/** Directives drawing a dungeon, saying what its squares hold and show, and walking it. */
export const DUNGEON_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    dungeon: declareDungeon,
    [MARK_DIRECTIVE]: describeMark,
    walk: readWalkDirective,
    view: readViewDirective,
}
