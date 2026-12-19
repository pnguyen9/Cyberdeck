import {
    GAUGE_COLORS,
    GAUGE_PLACES,
    WALK_FACINGS,
    type AnimationSpec,
    type InlineStageCommand,
    type ListPlace,
    type ListValue,
    type Placement,
    type StageCommand,
    type StoredAskBound,
    type StoredChoice,
    type StoredCount,
    type StoredGrid,
    type StoredCondition,
    type StoredNode,
    type StoredPage,
} from './storyFormat'
import {
    array,
    boolean,
    duration,
    fail,
    finiteNumber,
    integer,
    nullable,
    object,
    oneOf,
    percentage,
    record,
    string,
    withFlag,
    withOptional,
    type Check,
} from './documentChecks'

/** Branches inside branches. Far beyond any story, and low enough to keep the stack safe. */
const MAXIMUM_NESTING = 64

/** A picture a decision's value names, `[card1: {Drawn}]`: the decision, kept only when there is one. */
function withValueFrom<Shape extends object>(check: Check<Shape>): Check<Shape & { from?: string }> {
    return withOptional('from', string, check)
}


/** A bound of a number asked for: a number, or a counter. */
const askBound: Check<StoredAskBound> = (value, path) => {
    const fields = record(value, path)

    return fields.type === 'amount' ? { type: 'amount', amount: integer(fields.amount, `${path}.amount`) }
        : fields.type === 'counter' ? { type: 'counter', counterId: string(fields.counterId, `${path}.counterId`) }
            : fail(`${path}.type`, 'amount or counter')
}

export const animationKind = oneOf('instant', 'fade', 'slide-from-left', 'slide-from-right', 'slide-to-left', 'slide-to-right')
export const facing = oneOf('left', 'right')
const depth = oneOf('near', 'middle', 'far')

const animation: Check<AnimationSpec> = object({ kind: nullable(animationKind), durationMs: nullable(duration), wait: boolean })

const placement: Check<Placement> = (value, path) => {
    const fields = record(value, path)

    switch (fields.type) {
        case 'auto':
            return { type: 'auto' }
        case 'preset':
            return { type: 'preset', presetId: string(fields.presetId, `${path}.presetId`) }
        case 'exact':
            return { type: 'exact', x: percentage(fields.x, `${path}.x`) }
        default:
            return fail(`${path}.type`, 'auto, preset or exact')
    }
}

/**
 * A move back to the middle depth names where to. `middle` alone is the centre in the text, so a move
 * to the middle depth that keeps its place could neither be written nor read back as it is. The
 * importer never makes one. `[move: marie 25% middle]` says where.
 */
function movesSomewhere(check: Check<Extract<StageCommand, { type: 'move' }>>): Check<Extract<StageCommand, { type: 'move' }>> {
    return (value, path) => {
        const move = check(value, path)

        return move.placement === null && move.depth === 'middle'
            ? fail(`${path}.placement`, 'a position, which a move to the middle depth names')
            : move
    }
}

const STAGE_COMMANDS: { [Type in StageCommand['type']]: Check<Extract<StageCommand, { type: Type }>> } = {
    background: withValueFrom(object({ type: oneOf('background'), backgroundId: string })),
    transition: object({ type: oneOf('transition'), name: string, durationMs: nullable(duration) }),
    shake: object({ type: oneOf('shake'), strength: oneOf('light', 'strong'), durationMs: nullable(duration) }),
    flash: object({ type: oneOf('flash'), color: oneOf('white', 'red', 'black'), durationMs: nullable(duration) }),
    fade: object({ type: oneOf('fade'), direction: oneOf('out', 'in'), color: oneOf('black', 'white'), durationMs: nullable(duration) }),
    tint: object({ type: oneOf('tint'), tint: nullable(oneOf('sepia', 'night', 'grey')) }),
    continued: object({ type: oneOf('continued'), text: nullable(string) }),
    gameMode: withFlag('untilEnding', object({ type: oneOf('gameMode'), on: boolean })),
    noGoingBack: withFlag('untilEnding', object({ type: oneOf('noGoingBack'), on: boolean })),
    textMode: object({ type: oneOf('textMode'), mode: oneOf('box', 'full') }),
    clear: object({ type: oneOf('clear') }),
    illustration: withValueFrom(object({ type: oneOf('illustration'), illustrationId: nullable(string) })),
    music: object({ type: oneOf('music'), musicId: nullable(string) }),
    sound: object({ type: oneOf('sound'), soundId: string }),
    voice: object({ type: oneOf('voice'), soundId: string }),
    video: object({ type: oneOf('video'), videoId: string }),
    enter: withValueFrom(
        object({
            type: oneOf('enter'),
            characterId: string,
            expressionId: string,
            placement,
            facing: nullable(facing),
            depth: nullable(depth),
            animation,
        }),
    ),
    exit: object({ type: oneOf('exit'), characterId: string, animation }),
    move: movesSomewhere(
        object({ type: oneOf('move'), characterId: string, placement: nullable(placement), depth: nullable(depth), animation }),
    ),
    expression: withOptional(
        'turn',
        withFlag('wait', object({ durationMs: duration })),
        withValueFrom(object({ type: oneOf('expression'), characterId: string, expressionId: string })),
    ),
    wait: object({
        type: oneOf('wait'),
        seconds: (value, path) =>
            finiteNumber(value, path) >= 0 && (value as number) <= 600 ? (value as number) : fail(path, 'at most ten minutes, in seconds'),
    }),
}

const stageCommand: Check<StageCommand> = (value, path) => {
    const type = record(value, path).type
    const check = Object.hasOwn(STAGE_COMMANDS, type as string) ? STAGE_COMMANDS[type as StageCommand['type']] : undefined

    return check === undefined ? fail(`${path}.type`, 'a stage command') : check(value, path)
}

const inlineStageCommand: Check<InlineStageCommand> = (value, path) =>
    ({ ...stageCommand(value, path), offset: finiteNumber(record(value, path).offset, `${path}.offset`) })

export function condition(value: unknown, path: string, depth: number): StoredCondition {
    if (depth > MAXIMUM_NESTING) {
        return fail(path, `at most ${String(MAXIMUM_NESTING)} nested conditions`)
    }
    const fields = record(value, path)

    if (fields.type === 'is') {
        return object({ type: oneOf('is'), decisionId: string, valueId: string, negated: boolean })(value, path)
    }

    if (fields.type === 'remembered') {
        return object({ type: oneOf('remembered'), memoryId: string, negated: boolean })(value, path)
    }

    if (fields.type === 'endingSeen') {
        return object({ type: oneOf('endingSeen'), endingId: string, negated: boolean })(value, path)
    }

    if (fields.type === 'counter') {
        return withOptional(
            'otherCounterId',
            string,
            object({ type: oneOf('counter'), counterId: string, operator: oneOf('=', '!=', '<', '<=', '>', '>='), amount: integer }),
        )(value, path)
    }

    if (fields.type === 'listItem') {
        return {
            type: 'listItem',
            listId: string(fields.listId, `${path}.listId`),
            place: listPlace(fields.place, `${path}.place`),
            value: listValue(fields.value, `${path}.value`),
            negated: boolean(fields.negated, `${path}.negated`),
        }
    }

    if (fields.type === 'listSize') {
        return withOptional(
            'otherCounterId',
            string,
            object({ type: oneOf('listSize'), listId: string, operator: oneOf('=', '!=', '<', '<=', '>', '>='), amount: integer }),
        )(value, path)
    }

    if (fields.type === 'and' || fields.type === 'or') {
        const conditions = Array.isArray(fields.conditions) ? fields.conditions : fail(`${path}.conditions`, 'a list')

        return {
            type: fields.type,
            conditions: conditions.map((part, index) => condition(part, `${path}.conditions[${String(index)}]`, depth + 1)),
        }
    }
    return fail(`${path}.type`, 'is, counter, remembered, endingSeen, and or or')
}

type NodeOf<Type extends StoredNode['type']> = Extract<StoredNode, { type: Type }>

/** Checks a node of one kind, given its fields; `depth` counts the blocks around it. */
type NodeCheck<Type extends StoredNode['type']> = (fields: Record<string, unknown>, path: string, depth: number) => NodeOf<Type>

/** Nodes holding nodes go no deeper than `MAXIMUM_NESTING`. */
function nodesWithin(fields: Record<string, unknown>, path: string, depth: number): StoredNode[] {
    const nodes = Array.isArray(fields.nodes) ? fields.nodes : fail(`${path}.nodes`, 'a list')

    return nodes.map((inner, index) => node(inner, `${path}.nodes[${String(index)}]`, depth + 1))
}

const pageNode: NodeCheck<'page'> = (fields, path) => {
    const page: StoredPage = object({
        type: oneOf('page'),
        id: string,
        kind: oneOf('narration', 'dialogue'),
        speakerId: nullable(string),
        text: string,
        commandsBefore: array(stageCommand),
        inlineCommands: array(inlineStageCommand),
    })(fields, path)

    // Players reach inline commands in the order of the text.
    page.inlineCommands.sort((first, second) => first.offset - second.offset)

    if (fields.styles !== undefined) {
        page.styles = array(object({ start: finiteNumber, end: finiteNumber, styleId: string }))(fields.styles, `${path}.styles`)
        page.styles.forEach((span, index) => {
            if (span.start < 0 || span.start > span.end || span.end > page.text.length) {
                fail(`${path}.styles[${String(index)}]`, 'a part of the page text')
            }
        })
    }
    return page
}

const choiceNode: NodeCheck<'choice'> = (fields, path) => {
    const choice: StoredChoice = object({
        type: oneOf('choice'),
        id: string,
        decisionId: string,
        options: array(
            withFlag(
                'timeout',
                object({
                    id: string,
                    text: string,
                    valueId: string,
                    condition: (option, optionPath) => (option === null ? null : condition(option, optionPath, 0)),
                }),
            ),
        ),
    })(fields, path)

    if (fields.timeLimitMs !== undefined) {
        choice.timeLimitMs = duration(fields.timeLimitMs, `${path}.timeLimitMs`)
    }

    if (fields.below !== undefined) {
        choice.below = fields.below === true ? true : fail(`${path}.below`, 'true')
    }

    if (fields.buttonsStay !== undefined) {
        choice.buttonsStay = fields.buttonsStay === true ? true : fail(`${path}.buttonsStay`, 'true')
    }

    if (fields.streetCharacterId !== undefined) {
        choice.streetCharacterId = string(fields.streetCharacterId, `${path}.streetCharacterId`)
    }
    return choice
}

const listNode: NodeCheck<'list'> = (fields, path) => {
    const change = record(fields.change, `${path}.change`)
    const id = string(fields.id, `${path}.id`)
    const listId = string(fields.listId, `${path}.listId`)

    switch (change.type) {
        case 'set':
            return {
                type: 'list',
                id,
                listId,
                change: {
                    type: 'set',
                    place: listPlace(change.place, `${path}.change.place`),
                    value: listValue(change.value, `${path}.change.value`),
                },
            }
        case 'add':
            return { type: 'list', id, listId, change: { type: 'add', value: listValue(change.value, `${path}.change.value`) } }
        case 'shuffle':
        case 'clear':
            return { type: 'list', id, listId, change: { type: change.type } }
        default:
            return fail(`${path}.change.type`, 'set, add, shuffle or clear')
    }
}

const gridNode: NodeCheck<'grid'> = (fields, path) => {
    const grid: Check<StoredGrid> = object({
        type: oneOf('grid'),
        id: string,
        counterId: string,
        columns: integer,
        rows: integer,
        listId: string,
        characterId: nullable(string),
    })

    return withFlag(
        'edgeToEdge',
        withOptional(
            'markCounterId',
            string,
            withOptional('caption', string, withOptional('rowsFrom', string, withOptional('columnsFrom', string, grid))),
        ),
    )(fields, path)
}

const takeNode: NodeCheck<'take'> = (fields, path) => {
    const into = record(fields.into, `${path}.into`)

    return {
        type: 'take',
        id: string(fields.id, `${path}.id`),
        listId: string(fields.listId, `${path}.listId`),
        end: oneOf('first', 'last')(fields.end, `${path}.end`),
        into:
            into.type === 'decision'
                ? { type: 'decision', decisionId: string(into.decisionId, `${path}.into.decisionId`) }
                : { type: 'counter', counterId: string(into.counterId, `${path}.into.counterId`) },
    }
}

const countNode: NodeCheck<'count'> = (fields, path) => {
    const count: StoredCount = object({
        type: oneOf('count'),
        id: string,
        counterId: string,
        operation: oneOf('add', 'set', 'random'),
        amount: integer,
    })(fields, path)

    if (fields.from !== undefined) {
        const from = record(fields.from, `${path}.from`)

        count.from = {
            counterId: string(from.counterId, `${path}.from.counterId`),
            factor: finiteNumber(from.factor, `${path}.from.factor`),
        }
    }

    if (fields.fromItem !== undefined) {
        const fromItem = record(fields.fromItem, `${path}.fromItem`)

        count.fromItem = {
            listId: string(fromItem.listId, `${path}.fromItem.listId`),
            place: listPlace(fromItem.place, `${path}.fromItem.place`),
        }
    }

    if (count.operation === 'random') {
        const maximum = integer(fields.maximum, `${path}.maximum`)

        count.maximum = maximum >= count.amount ? maximum : fail(`${path}.maximum`, 'a number at least the lowest one')
    }
    return count
}

const loopNode: NodeCheck<'loop'> = (fields, path, depth) => {
    if (depth > MAXIMUM_NESTING) {
        return fail(path, `at most ${String(MAXIMUM_NESTING)} nested blocks`)
    }
    return { type: 'loop', id: string(fields.id, `${path}.id`), nodes: nodesWithin(fields, path, depth) }
}

const conditionNode: NodeCheck<'condition'> = (fields, path, depth) => {
    if (depth > MAXIMUM_NESTING) {
        return fail(path, `at most ${String(MAXIMUM_NESTING)} nested branches`)
    }
    const branches = Array.isArray(fields.branches) ? fields.branches : fail(`${path}.branches`, 'a list')

    return {
        type: 'condition',
        id: string(fields.id, `${path}.id`),
        branches: branches.map((branch, index) => {
            const branchPath = `${path}.branches[${String(index)}]`
            const branchFields = record(branch, branchPath)
            const nodes = nodesWithin(branchFields, branchPath, depth)

            return {
                id: string(branchFields.id, `${branchPath}.id`),
                condition: branchFields.condition === null ? null : condition(branchFields.condition, `${branchPath}.condition`, 0),
                nodes,
            }
        }),
    }
}

const STORY_NODES: { [Type in StoredNode['type']]: NodeCheck<Type> } = {
    page: pageNode,
    stage: object({ type: oneOf('stage'), id: string, commands: array(stageCommand) }),
    choice: choiceNode,
    ask: object({ type: oneOf('ask'), id: string, askedNameId: string }),
    list: listNode,
    grid: gridNode,
    take: takeNode,
    copy: object({ type: oneOf('copy'), id: string, decisionId: string, fromDecisionId: string }),
    draw: object({ type: oneOf('draw'), id: string, decisionId: string, notInDecisionId: nullable(string) }),
    gauge: object({
        type: oneOf('gauge'),
        id: string,
        counterId: nullable(string),
        shown: nullable(object({
            maximum: askBound,
            place: oneOf(...GAUGE_PLACES),
            color: nullable(oneOf(...GAUGE_COLORS)),
            numbers: boolean,
            label: nullable(string),
        })),
    }),
    askNumber: object({
        type: oneOf('askNumber'),
        id: string,
        counterId: string,
        defaultAmount: integer,
        minimum: nullable(askBound),
        maximum: nullable(askBound),
    }),
    askCode: withFlag('exact', object({
        type: oneOf('askCode'),
        id: string,
        decisionId: string,
        rightValueId: string,
        wrongValueId: string,
        answers: array(string),
    })),
    walk: withOptional('from', object({ letter: string, facing: oneOf(...WALK_FACINGS) }), object({ type: oneOf('walk'), id: string, dungeonId: string })),
    set: object({ type: oneOf('set'), id: string, decisionId: string, valueId: string }),
    unset: object({ type: oneOf('unset'), id: string, decisionId: string, valueId: nullable(string) }),
    count: countNode,
    ending: object({ type: oneOf('ending'), id: string, endingId: string }),
    remember: withFlag('forget', object({ type: oneOf('remember'), id: string, memoryId: string })),
    definition: object({ type: oneOf('definition'), id: string, kind: oneOf('decision', 'counter', 'style'), definedId: string }),
    break: object({ type: oneOf('break'), id: string }),
    play: object({ type: oneOf('play'), id: string, sceneId: string }),
    loop: loopNode,
    condition: conditionNode,
}

/** A node of a chapter, at `depth` blocks deep. */
export function node(value: unknown, path: string, depth: number): StoredNode {
    const type = record(value, path).type
    const check = Object.hasOwn(STORY_NODES, type as string) ? STORY_NODES[type as StoredNode['type']] as NodeCheck<StoredNode['type']> : undefined

    return check === undefined ? fail(`${path}.type`, 'a story node') : check(record(value, path), path, depth)
}

/** A place in a list: a number from 1, or a counter. */
const listPlace: Check<ListPlace> = (value, path) => {
    const fields = record(value, path)

    return fields.type === 'number' ? { type: 'number', number: integer(fields.number, `${path}.number`) }
        : fields.type === 'counter' ? { type: 'counter', counterId: string(fields.counterId, `${path}.counterId`) }
            : fail(`${path}.type`, 'number or counter')
}

/** A value given to or tested in a list. */
const listValue: Check<ListValue> = (value, path) => {
    const fields = record(value, path)

    switch (fields.type) {
        case 'text':
            return { type: 'text', text: string(fields.text, `${path}.text`) }
        case 'decision':
            return { type: 'decision', decisionId: string(fields.decisionId, `${path}.decisionId`) }
        case 'counter':
            return { type: 'counter', counterId: string(fields.counterId, `${path}.counterId`) }
        case 'item':
            return { type: 'item', listId: string(fields.listId, `${path}.listId`), place: listPlace(fields.place, `${path}.place`) }
        default:
            return fail(`${path}.type`, 'text, decision, counter or item')
    }
}
