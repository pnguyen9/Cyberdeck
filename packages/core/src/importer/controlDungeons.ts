import { isMarkLetter } from '../format/dungeons'
import { subjectOf, type ControlContext, type ControlHandler, type WrittenControl } from './controlContext'
import type { MarkSentence } from './importTypes'
import { asInTags, MARK_DIRECTIVE, readCondition } from './readControl'

/** `[dungeon: Undercroft]`: the lines after it, up to `[end]`, are its map. */
function declareDungeon({ text, line }: WrittenControl, context: ControlContext) {
    const name = text.trim()

    if (name === '') {
        context.addProblem('error', 'invalidDungeon', line)
        return
    }
    const dungeon = { sourceLine: line, name, rows: [], marks: [] }

    context.result.dungeons = [...context.result.dungeons ?? [], dungeon]
    context.openDungeon(dungeon)
}

/** What a mark holds so far, as its phrases are read one after another. */
type MarkParts = Omit<MarkSentence, 'sourceLine' | 'letter'>

/** A phrase of a mark's sentence: the part it fills in, or null when the phrase does not read. */
type PhraseReader = (said: string, parts: MarkParts) => MarkParts | null

/** Each phrase a mark's sentence may hold, by its first words, each at most once. */
const PHRASES: readonly { pattern: RegExp; read: PhraseReader }[] = [
    { pattern: /^play\s+(\S.*)$/i, read: (scene, parts) => parts.play === undefined ? { ...parts, play: scene } : null },
    { pattern: /^once$/i, read: (_said, parts) => parts.once === undefined ? { ...parts, once: true } : null },
    { pattern: /^only\s+if\s+(\S.*)$/i, read: (condition, parts) => parts.condition === undefined ? { ...parts, condition: readCondition(condition) } : null },
    { pattern: /^door$/i, read: (_said, parts) => parts.door === undefined ? { ...parts, door: true } : null },
    {
        pattern: /^locked\s+until\s+(\S.*)$/i,
        read: (condition, parts) => parts.lockedUntil === undefined ? { ...parts, lockedUntil: readCondition(condition) } : null,
    },
    { pattern: /^way\s+out\s*=\s*(\S.*)$/i, read: (value, parts) => parts.wayOut === undefined ? { ...parts, wayOut: asInTags(value) } : null },
]

/** The phrases of a sentence, read in order. Null when one does not read, or when they do not go together. */
function readMarkParts(sentence: string): MarkParts | null {
    let parts: MarkParts | null = {}

    for (const phrase of sentence.split(',').map(written => written.trim().replace(/\s+/g, ' '))) {
        const reader = PHRASES.map(candidate => ({ candidate, match: candidate.pattern.exec(phrase) })).find(({ match }) => match !== null)

        parts = reader === undefined || parts === null ? null : reader.candidate.read((reader.match?.[1] ?? '').trim(), parts)
    }

    if (parts === null) {
        return null
    }
    const doesSomething = parts.play !== undefined || parts.door === true || parts.wayOut !== undefined
    // `once` tells how often a scene plays, and `locked until` when a door opens: neither stands alone.
    const goesTogether = (parts.once === undefined || parts.play !== undefined) && (parts.lockedUntil === undefined || parts.door === true)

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

    for (const condition of [parts.condition, parts.lockedUntil]) {
        if (condition?.type === 'invalid') {
            context.addProblem('error', 'invalidCondition', line, condition.text)
        }
    }
    dungeon.marks.push({ sourceLine: line, letter: directive.mark, ...parts })
}

/** Directives drawing a dungeon and saying what its squares hold. */
export const DUNGEON_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    dungeon: declareDungeon,
    [MARK_DIRECTIVE]: describeMark,
}
