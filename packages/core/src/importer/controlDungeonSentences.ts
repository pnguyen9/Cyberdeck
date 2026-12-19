import { DUNGEON_SOUND_KINDS, WALK_FACINGS, type DungeonSoundKind } from '../format/storyFormat'
import { isOneOf } from '../shared/isOneOf'
import { subjectOf, type ControlContext, type ControlHandler, type WrittenControl } from './controlContext'
import { playedPhrases, playsTogether, quotedLineIn, readPhrases, type SentencePhrase } from './controlDungeons'
import type { DungeonDeclaration, EveryStepSentence } from './importTypes'
import { asInTags, readAddition, readAssignment } from './readControl'

/** What `[every step]` holds so far, as its phrases are read one after another. */
type EveryStepParts = Omit<EveryStepSentence, 'sourceLine'>

/** `add Steps`, `add Candle -1`: as `[add]` reads it, a counter only. */
function readAddPhrase(written: string, parts: EveryStepParts): EveryStepParts | null {
    const addition = written.includes('=') ? null : readAddition(written)

    return addition === null ? null : {
        ...parts,
        changes: [
            ...parts.changes,
            { type: 'add', sourceLine: 0, counter: addition.name, amount: addition.amount, ...(addition.from === undefined ? {} : { from: addition.from }) },
        ],
    }
}

/** `set Danger = random 1 20`, `set Mood = Wary`: as `[set]` reads it. */
function readSetPhrase(written: string, parts: EveryStepParts): EveryStepParts | null {
    const assignment = readAssignment(written)

    return assignment === null ? null : {
        ...parts,
        changes: [...parts.changes, { type: 'set', sourceLine: 0, decision: assignment.name, value: assignment.value }],
    }
}

/** Each phrase `[every step]` may hold: changes, as often as written, then what plays and when, each once. */
const EVERY_STEP_PHRASES: readonly SentencePhrase<EveryStepParts>[] = [
    { pattern: /^add\s+(\S.*)$/i, read: readAddPhrase },
    { pattern: /^set\s+(\S.*)$/i, read: readSetPhrase },
    ...playedPhrases<EveryStepParts>(),
]

/**
 * The dungeon a sentence written under a map belongs to: the last drawn above. Null, and reported, when there is none,
 * or when the dungeon already has the part this sentence gives.
 */
function dungeonAbove(
    { directive, line }: WrittenControl,
    context: ControlContext,
    isGiven: (dungeon: DungeonDeclaration) => boolean,
): DungeonDeclaration | null {
    const dungeon = context.result.dungeons?.at(-1)

    if (dungeon === undefined || isGiven(dungeon)) {
        context.addProblem('error', dungeon === undefined ? 'dungeonSentenceWithoutDungeon' : 'dungeonSentenceTwice', line, directive.name)
        return null
    }
    return dungeon
}

/**
 * `[every step: add Steps, set Danger = random 1 20, play Wandering foe, only if Danger is 1]`: what each step does in
 * the dungeon drawn above. A sentence with nothing to do, a condition with nothing to play, or a scene and a line
 * together do not read.
 */
function readEveryStep(written: WrittenControl, context: ControlContext) {
    const sentence = written.directive.written ?? written.text
    const parts = readPhrases(sentence, EVERY_STEP_PHRASES, { changes: [] })
    const isPlayed = parts !== null && (parts.play !== undefined || parts.line !== undefined)

    if (parts === null || !playsTogether(parts) || !(isPlayed || (parts.changes.length > 0 && parts.condition === undefined))) {
        context.addProblem('error', 'invalidEveryStep', written.line, subjectOf(sentence))
        return
    }
    const dungeon = dungeonAbove(written, context, candidate => candidate.everyStep !== undefined)

    if (dungeon === null) {
        return
    }

    if (parts.condition?.type === 'invalid') {
        context.addProblem('error', 'invalidCondition', written.line, parts.condition.text)
    }
    const changes = parts.changes.map(change => ({ ...change, sourceLine: written.line }))

    dungeon.everyStep = { ...parts, sourceLine: written.line, changes }
}

/** `[step sound: footstep]`: one of the project's sounds, played in place of the engine's own. */
function readDungeonSound(kind: DungeonSoundKind): ControlHandler {
    return (written, context) => {
        const sound = asInTags(written.text)

        if (sound === '') {
            context.addProblem('error', 'invalidDungeonSound', written.line, written.directive.name)
            return
        }
        const dungeon = dungeonAbove(written, context, candidate => candidate.sounds?.[kind] !== undefined)

        if (dungeon !== null) {
            dungeon.sounds = { ...dungeon.sounds, [kind]: sound }
        }
    }
}

/** `[stop walking: Fled]`: the walk under way ends once the scene playing it is over. */
function readStopWalking({ text, line }: WrittenControl, context: ControlContext) {
    const value = asInTags(text)

    if (value === '') {
        context.addProblem('error', 'invalidStopWalking', line)
        return
    }
    context.addNodeAfterStage({ type: 'stopWalking', sourceLine: line, value })
}

/** `[observe]`, `[observe: otherwise "Nothing here."]`: the party observes its square, the line said where there is nothing to. */
function readObserve({ directive, text, line }: WrittenControl, context: ControlContext) {
    const written = (directive.written ?? text).trim()
    const otherwise = /^otherwise\s+(\S.*)$/i.exec(written)?.[1]
    const said = otherwise === undefined ? null : quotedLineIn(otherwise)

    if (written !== '' && (said === null || said === '')) {
        context.addProblem('error', 'invalidObserve', line, subjectOf(written))
        return
    }
    context.addNodeAfterStage({ type: 'observe', sourceLine: line, ...(said === null ? {} : { otherwise: said }) })
}

/** `[place party: Undercroft 6,2 facing west]`: the dungeon, the square and, when given, the facing. */
function readPlaceParty({ directive, text, line }: WrittenControl, context: ControlContext) {
    const written = directive.written ?? text
    const placed = /^(.*\S)\s+(\d+)\s*,\s*(\d+)(?:\s+facing\s+(\S+))?$/i.exec(written.trim())

    if (placed === null) {
        context.addProblem('error', 'invalidPlaceParty', line, subjectOf(written))
        return
    }
    const [, dungeon = '', column = '', row = '', facing] = placed
    const facingRead = facing?.toLowerCase()

    if (facingRead !== undefined && !isOneOf(WALK_FACINGS, facingRead)) {
        context.addProblem('error', 'invalidFacing', line, facing)
        return
    }
    const square = `${String(Number(column))},${String(Number(row))}`

    context.addNodeAfterStage({ type: 'placeParty', sourceLine: line, dungeon, square, ...(facingRead === undefined ? {} : { facing: facingRead }) })
}

/** The directive giving a dungeon's sound for each moment: `step sound`, `bump sound`, `door sound`. */
export const DUNGEON_SOUND_DIRECTIVES: Readonly<Record<DungeonSoundKind, string>> = {
    step: 'step sound',
    bump: 'bump sound',
    door: 'door sound',
}

/** Directives saying what a dungeon does on every step and sounds like, and those a scene moves the party with. */
export const DUNGEON_SENTENCE_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    'every step': readEveryStep,
    ...Object.fromEntries(DUNGEON_SOUND_KINDS.map(kind => [DUNGEON_SOUND_DIRECTIVES[kind], readDungeonSound(kind)])),
    'stop walking': readStopWalking,
    'place party': readPlaceParty,
    observe: readObserve,
}
