import { importText } from '../importer/importText'
import type { Condition, ImportResult, StoryNode } from '../importer/importTypes'
import { flattenNodes } from '../importer/storyNodes'
import { placeholdersAsWritten } from '../format/textValues'

/** Pages wide and long enough that nothing in a probe is cut. */
const PROBE_LAYOUT = { lineWidth: 10_000, maxLines: 100, measureText: (text: string) => text.length }

/** What the probe's names are, beside the one tried. */
const PROBE_DECISION = 'Probe decision'
const PROBE_VALUE = 'Probe value'

/** Tags naming the name as a story would, `{…}` included: each must read it back as written. */
function probeText(kind: 'counter' | 'decision' | 'value', name: string): string {
    switch (kind) {
        case 'counter':
            return `[counter: ${name} = 0]\n[add: ${name} 1]\n[if: ${name} >= 1]\n{${name}}\n[end]`
        case 'decision':
            return `[decision: ${name} = ${PROBE_VALUE} | Other]\n[set: ${name} = ${PROBE_VALUE}]\n[if: ${name} is ${PROBE_VALUE}]\n{${name}}\n[end]`
        case 'value':
            return `[decision: ${PROBE_DECISION} = ${name} | Other]\n[set: ${PROBE_DECISION} = ${name}]\n[if: ${PROBE_DECISION} is ${name}]\nText\n[end]`
    }
}

/** The names a probe's tags read: the declared ones, those set or added to, and those tested. */
function namesRead(result: ImportResult, kind: 'counter' | 'decision' | 'value'): string[] {
    const nodes: StoryNode[] = flattenNodes(result.chapters.flatMap(chapter => chapter.nodes))
    const tested = (condition: Condition | null): string[] => {
        switch (condition?.type) {
            case 'compare':
                return [condition.counter]
            case 'is':
                return [kind === 'value' ? condition.value : condition.decision]
            default:
                return []
        }
    }
    const changed = nodes.flatMap(node => {
        if (node.type === 'add') {
            return [node.counter]
        }
        return node.type === 'set' ? [kind === 'value' ? node.value : node.decision] : []
    })
    const conditions = nodes.flatMap(node => node.type === 'condition' ? node.branches.flatMap(branch => tested(branch.condition)) : [])
    const declared = kind === 'counter' ? result.counters.map(counter => counter.name)
        : result.decisions.flatMap(decision => kind === 'value' ? decision.values.slice(0, 1) : [decision.name])

    return [...declared, ...changed, ...conditions]
}

/**
 * Whether a decision's name reads back whole from a code asked with nothing declaring it, as the text written back
 * gives it: `Same as before` would read as `Same`, its field showing `before`.
 */
function readsAsAskedCode(name: string): boolean {
    const result = importText(`[ask code: ${name} = ${PROBE_VALUE}]`, { layout: PROBE_LAYOUT, locale: 'en' })
    const asked = flattenNodes(result.chapters.flatMap(chapter => chapter.nodes)).find(node => node.type === 'askCode')

    return asked?.decision === name && asked.shownAs === undefined
}

/**
 * Whether a name reads back as written wherever the story's tags would write it: a declaration, a `[set]` or an
 * `[add]`, a condition, a counter's or a decision's `{…}`, and a code asked. `Trust = 2`, `Gold]` or `Go{ld` would not.
 */
export function nameReadsAs(kind: 'counter' | 'decision' | 'value', name: string): boolean {
    const result = importText(probeText(kind, name), { layout: PROBE_LAYOUT, locale: 'en' })
    const read = namesRead(result, kind)
    const isShownWhole = kind === 'value' || placeholdersAsWritten(`{${name}}`).join() === name

    return isShownWhole && !result.problems.some(problem => problem.severity === 'error') && read.length >= 3 && read.every(written => written === name)
        && (kind !== 'decision' || readsAsAskedCode(name))
}
