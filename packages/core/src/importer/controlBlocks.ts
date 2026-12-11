import type { ControlContext, ControlHandler, WrittenControl } from './controlContext'
import type { ConditionNode } from './importTypes'
import { readCondition } from './readControl'

/** `conditionText` is null for `[else]`. */
function addBranch(condition: ConditionNode, conditionText: string | null, line: number, context: ControlContext) {
    const branchCondition = conditionText === null ? null : readCondition(conditionText)

    if (branchCondition?.type === 'invalid') {
        context.addProblem('error', 'invalidCondition', line, conditionText ?? undefined)
    }
    condition.branches.push({ sourceLine: line, condition: branchCondition, nodes: [] })
}

function openCondition({ text, line }: WrittenControl, context: ControlContext) {
    const condition: ConditionNode = { type: 'condition', sourceLine: line, branches: [] }

    context.openBlock(condition)
    addBranch(condition, text, line, context)
}

/** `[else if: …]` and `[else]`: the next branch of the innermost open condition. */
function openBranch({ directive, text, line }: WrittenControl, context: ControlContext) {
    const condition = context.innermostBlock()

    if (condition?.type !== 'condition') {
        context.addProblem('error', 'elseWithoutIf', line)
        return
    }

    // After `[else]`, a branch would never be played.
    if (condition.branches.some(branch => branch.condition === null)) {
        context.addProblem('error', 'branchAfterElse', line)
        return
    }
    context.flushPendingDirectives()
    addBranch(condition, directive.name === 'else' ? null : text, line, context)
}

function closeBlock({ line }: WrittenControl, context: ControlContext) {
    if (context.innermostBlock() === undefined) {
        context.addProblem('error', 'endWithoutIf', line)
        return
    }
    context.closeBlock()
}

function readBreak({ line }: WrittenControl, context: ControlContext) {
    if (!context.isInsideLoop()) {
        context.addProblem('error', 'breakOutsideLoop', line)
        return
    }
    context.addNodeAfterStage({ type: 'break', sourceLine: line })
}

/** Only first in a chapter, definitions apart: a scene is played when asked, and a chapter cannot stop half way. */
function readChapterCondition({ text, line }: WrittenControl, context: ControlContext) {
    const chapter = context.ensureChapter(line)

    if (
        context.result.scenes.includes(chapter)
        || chapter.nodes.some(node => node.type !== 'definition')
        || chapter.condition !== undefined
        || context.hasOpenChoice()
    ) {
        context.addProblem('error', 'onlyIfMisplaced', line)
        return
    }
    const condition = readCondition(text)

    if (condition.type === 'invalid') {
        context.addProblem('error', 'invalidCondition', line, text)
    }
    chapter.condition = condition
}

/** Directives opening and closing conditions and loops, leaving a loop, and making a chapter conditional. */
export const BLOCK_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    if: openCondition,
    'else if': openBranch,
    else: openBranch,
    end: closeBlock,
    'end if': closeBlock,
    loop: ({ line }, context) => {
        context.openBlock({ type: 'loop', sourceLine: line, nodes: [] })
    },
    break: readBreak,
    'only if': readChapterCondition,
}
