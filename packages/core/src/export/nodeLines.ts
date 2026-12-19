import { writtenAmount } from '../format/counterNumbers'
import { listValueText } from '../format/lists'
import { nameOf } from '../format/names'
import type { ChapterDocument, ProjectDocument, StoredNode } from '../format/storyFormat'
import { TAG_KEYWORDS, tagText } from '../format/tags'
import {
    counterValueText,
    describeAskNumber,
    describeAskCode,
    describeAssignment,
    describeCopy,
    describeDraw,
    describeGauge,
    describeGrid,
    describeListNode,
    describeWalk,
} from '../storyboard/describeNodes'
import { conditionText } from './conditionText'
import { definitionLine } from './definitionLines'
import { directiveText } from './directiveText'
import { pageText } from './pageText'

/** What writing a node may see of the text under way, and how it adds to it. */
export interface NodeWriting {
    readonly project: ProjectDocument
    readonly scenes: readonly ChapterDocument[]
    /** The language written, for the names players read. */
    readonly language: string
    readonly line: (text: string) => void
    /** Writes nodes inside this one: a branch, the body of a loop. */
    readonly nodes: (nodes: readonly StoredNode[]) => void
}

type NodeOf<Type extends StoredNode['type']> = Extract<StoredNode, { type: Type }>

type NodeLines<Type extends StoredNode['type']> = (node: NodeOf<Type>, writing: NodeWriting) => void

function decisionOf(project: ProjectDocument, decisionId: string) {
    return project.decisions.find(decision => decision.id === decisionId)
}

const writePage: NodeLines<'page'> = (node, { project, line }) => {
    const text = pageText(node, project)

    if (node.kind === 'narration' && /^[#>]/.test(text)) {
        // Alone on its line, this text would read as a heading or an option. So what comes before
        // the page opens the line, or `[wait: 0]` when nothing does.
        const opening =
            node.commandsBefore.length === 0 ? '[wait: 0]' : node.commandsBefore.map(command => directiveText(command, project)).join(' ')

        line(`${opening}${text}`)
    } else {
        node.commandsBefore.forEach(command => { line(directiveText(command, project)) })
        line(text)
    }
}

const writeChoice: NodeLines<'choice'> = (node, { project, line }) => {
    const decision = decisionOf(project, node.decisionId)
    const timeLimit = node.timeLimitMs === undefined ? '' : ` ${String(node.timeLimitMs / 1000)}s`

    const buttonsStay = node.buttonsStay === true ? ', buttons stay' : ''
    const street = node.streetCharacterId === undefined ? '' : ` as a street of ${nameOf(project.characters, node.streetCharacterId)}`

    line(`[choice: ${decision?.name ?? '?'}${timeLimit}${node.below === true ? ' below' : ''}${street}${buttonsStay}]`)

    for (const option of node.options) {
        const condition = option.condition === null ? '' : ` [if: ${conditionText(option.condition, project)}]`
        const timeout = option.timeout === true ? ' [timeout]' : ''
        const value = decision?.values.find(candidate => candidate.id === option.valueId)

        line(`> ${option.text} = ${value?.name ?? '?'}${condition}${timeout}`)
    }
}

const writeGrid: NodeLines<'grid'> = (node, { project, line }) => {
    line(`[${describeGrid(node, project)}]`)

    if (node.caption !== undefined) {
        line(`> ${node.caption}`)
    }
}

const writeAsk: NodeLines<'ask'> = (node, { project, line }) => {
    const asked = project.askedNames.find(candidate => candidate.id === node.askedNameId)

    line(`[ask: ${asked?.name ?? '?'}${asked === undefined || asked.defaultName === '' ? '' : ` = ${asked.defaultName}`}]`)
}

const writeCondition: NodeLines<'condition'> = (node, { project, line, nodes }) => {
    const first = node.branches[0]

    if (first?.condition === null) {
        // A first branch without a test is always played, so its nodes are all there is to write.
        nodes(first.nodes)
        return
    }

    for (const [index, branch] of node.branches.entries()) {
        line(branch.condition === null ? '[else]' : `[${index === 0 ? 'if' : 'else if'}: ${conditionText(branch.condition, project)}]`)
        nodes(branch.nodes)
    }
    line(tagText(TAG_KEYWORDS.end))
}

const writeLoop: NodeLines<'loop'> = (node, { line, nodes }) => {
    line('[loop]')
    nodes(node.nodes)
    line(tagText(TAG_KEYWORDS.end))
}

const writeSet: NodeLines<'set'> = (node, { project, line }) => {
    line(`[set: ${describeAssignment(node.decisionId, node.valueId, project)}]`)
}

const writeCount: NodeLines<'count'> = (node, { project, line }) => {
    const counter = project.counters.find(candidate => candidate.id === node.counterId)
    const name = counter?.name ?? '?'
    // A number in the counter's units, as a tag writes it, with the decimals the counter keeps.
    const amount = (units: number) => writtenAmount(units, counter ?? {})
    const from = node.fromItem !== undefined ? listValueText({ type: 'item', ...node.fromItem }, project)
        : node.from === undefined ? null : counterValueText(node.from, project)

    line(node.operation === 'add' ? `[add: ${name} ${from ?? amount(node.amount)}]`
        : node.operation === 'random' ? `[set: ${name} = random ${amount(node.amount)} ${amount(node.maximum ?? node.amount)}]`
            : `[set: ${name} = ${from ?? amount(node.amount)}]`)
}

const writeUnset: NodeLines<'unset'> = (node, { project, line }) => {
    const decision = decisionOf(project, node.decisionId)
    const value = node.valueId === null ? '' : ` = ${nameOf(decision?.values, node.valueId)}`

    line(`[unset: ${decision?.name ?? '?'}${value}]`)
}

/** `[ending: Name]`, with what players read of it in the language written, when it has its own. */
const writeEnding: NodeLines<'ending'> = (node, { project, language, line }) => {
    const ending = project.endings.find(candidate => candidate.id === node.endingId)
    const shownAs = ending?.translations?.[language]

    line(`[ending: ${ending?.name ?? '?'}${shownAs === undefined ? '' : ` = ${shownAs}`}]`)
}

const writeRemember: NodeLines<'remember'> = (node, { project, line }) => {
    const memory = project.memories.find(candidate => candidate.id === node.memoryId)

    line(`[${node.forget === true ? 'forget' : 'remember'}: ${memory?.name ?? '?'}]`)
}

const writeDefinition: NodeLines<'definition'> = (node, { project, line }) => {
    const written = definitionLine(project, node.kind, node.definedId)

    if (written !== null) {
        line(written)
    }
}

const writeListNode = (node: NodeOf<'list' | 'take'>, { project, line }: NodeWriting) => { line(`[${describeListNode(node, project)}]`) }

/** How each node is written as the lines that import back into it, by its type. */
const NODE_LINES: { [Type in StoredNode['type']]: NodeLines<Type> } = {
    page: writePage,
    stage: (node, { project, line }) => { node.commands.forEach(command => { line(directiveText(command, project)) }) },
    choice: writeChoice,
    askNumber: (node, { project, line }) => { line(`[${describeAskNumber(node, project)}]`) },
    askCode: (node, { project, line }) => { line(`[${describeAskCode(node, project)}]`) },
    walk: (node, { project, line }) => { line(`[${describeWalk(node, project)}]`) },
    gauge: (node, { project, line }) => { line(`[${describeGauge(node, project)}]`) },
    draw: (node, { project, line }) => { line(`[set: ${describeDraw(node, project)}]`) },
    copy: (node, { project, line }) => { line(`[set: ${describeCopy(node, project)}]`) },
    list: writeListNode,
    take: writeListNode,
    grid: writeGrid,
    ask: writeAsk,
    condition: writeCondition,
    loop: writeLoop,
    break: (_node, { line }) => { line('[break]') },
    play: (node, { scenes, line }) => { line(tagText(TAG_KEYWORDS.play, scenes.find(scene => scene.id === node.sceneId)?.title ?? '?')) },
    set: writeSet,
    count: writeCount,
    unset: writeUnset,
    ending: writeEnding,
    remember: writeRemember,
    definition: writeDefinition,
}

/** Writes a node as the lines that import back into it. */
export function writeNode(node: StoredNode, writing: NodeWriting) {
    const write = NODE_LINES[node.type] as NodeLines<StoredNode['type']>

    write(node, writing)
}
