import type { ControlContext, ControlHandler, WrittenControl } from './controlContext'
import type { StoryNode } from './importTypes'

function readPlay({ text, line }: WrittenControl, context: ControlContext) {
    if (text === '') {
        context.addProblem('error', 'missingSceneName', line)
        return
    }
    context.addNodeAfterStage({ type: 'play', sourceLine: line, scene: text })
}

/** `[ending: Name]`, or `[ending: Name = what players read]`, the name before `=` the one the story knows it by. */
function endingNode(text: string, line: number): StoryNode {
    const equals = text.indexOf('=')
    const name = equals === -1 ? text : text.slice(0, equals).trim()
    const shownAs = equals === -1 ? '' : text.slice(equals + 1).trim()

    return { type: 'ending', sourceLine: line, name, ...(shownAs === '' ? {} : { shownAs }) }
}

function readEnding({ text, line }: WrittenControl, context: ControlContext) {
    if (text === '') {
        context.addProblem('error', 'missingEndingName', line)
        return
    }
    context.addNodeAfterStage(endingNode(text, line))
}

/** `[remember: Name]` and `[forget: Name]`: a memory the profile keeps, or takes away. */
function readMemory({ directive, text, line }: WrittenControl, context: ControlContext) {
    if (text === '') {
        context.addProblem('error', 'missingMemoryName', line)
        return
    }
    const forget = directive.name === 'forget' ? { forget: true as const } : {}

    context.addNodeAfterStage({ type: 'remember', sourceLine: line, name: text, ...forget })
}

/** Known, so that the import explains how the story moves on: unknown, `[jump: …]` would read as a character named Jump. */
function rejectJump({ directive, line }: WrittenControl, context: ControlContext) {
    context.addProblem('error', 'noJumps', line, directive.name)
}

/** Directives marking a point of the story: a scene played, an ending, a memory, and jumps, which the syntax has none of. */
export const MARK_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    play: readPlay,
    ending: readEnding,
    remember: readMemory,
    forget: readMemory,
    label: rejectJump,
    jump: rejectJump,
}
