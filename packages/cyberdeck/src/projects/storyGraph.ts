import {
    describeCondition,
    dungeonsOf,
    type ChapterDocument,
    type ProjectDocument,
    type StoredNode,
    type StoredPage,
    type StoredWalk,
    type StoryWords,
} from '@cyberdeck/core'
import { documentTitle, type DocumentTitleWords } from './storyboard/documentTitle'
import {
    COLUMN_GAP,
    forked,
    LINE_HEIGHT,
    PADDING,
    shifted,
    shortText,
    single,
    stack,
    type Block,
    type GraphBox,
    type GraphEdge,
} from './graphBlocks'

export type { GraphBox, GraphBoxKind, GraphEdge } from './graphBlocks'

/**
 * The whole story as a map, laid out by itself: chapters one under the other, each block forking into
 * its branches side by side and joining again under them, loops as frames with their way back, endings
 * where routes stop, walks forking into their ways out, scenes in a column apart, linked to each play and walk that
 * plays them.
 */

export interface StoryGraph {
    boxes: GraphBox[]
    edges: GraphEdge[]
    width: number
    height: number
}

export interface GraphWords extends Pick<StoryWords, 'untitledChapter' | 'scene' | 'loop' | 'outOfTheLoop'> {
    pages: (count: number) => string
    onlyIf: (condition: string) => string
    otherwise: string
    elseIf: (condition: string) => string
    ifCondition: (condition: string) => string
    choice: (decision: string) => string
    walk: (dungeon: string) => string
    wayOut: (value: string) => string
}

const MAXIMUM_OPTIONS_SHOWN = 4
/** From a box's left side to its text, and from its top to its label's baseline. */
const TEXT_INSET = 12
const LABEL_BASELINE = 22

/** A text of a box, placed by the start of its baseline. */
export interface PlacedText {
    text: string
    x: number
    y: number
}

/** A box as a screen reader names it: its label, then each of its lines. */
export function boxName(box: Pick<GraphBox, 'label' | 'lines'>): string {
    return [box.label, ...box.lines].join(', ')
}

/** Where a box writes its label, then its lines one under the other. */
export function boxTexts(box: Pick<GraphBox, 'x' | 'y' | 'label' | 'lines'>): { label: PlacedText; lines: PlacedText[] } {
    const left = box.x + TEXT_INSET
    const labelY = box.y + LABEL_BASELINE

    return {
        label: { text: box.label, x: left, y: labelY },
        lines: box.lines.map((text, lineIndex) => ({ text, x: left, y: labelY + LINE_HEIGHT * (lineIndex + 1) })),
    }
}

/** What every part of the layout reads: the project, its names found by identifier, and the words to show. */
interface Layout {
    project: ProjectDocument
    decisionNames: ReadonlyMap<string, string>
    endingNames: ReadonlyMap<string, string>
    words: GraphWords
}

function layoutNodes(nodes: readonly StoredNode[], documentId: string, layout: Layout): Block {
    const { words } = layout
    const blocks: Block[] = []
    let run: StoredNode[] = []
    const flushRun = () => {
        const pages = run.filter((node): node is StoredPage => node.type === 'page')
        const first = pages[0]

        if (first !== undefined) {
            blocks.push(
                single({
                    id: `${documentId}/${first.id}`,
                    kind: 'pages',
                    label: words.pages(pages.length),
                    lines: [shortText(first.text)],
                    documentId,
                    nodeId: first.id,
                }),
            )
        }
        run = []
    }

    for (const node of nodes) {
        switch (node.type) {
            case 'page':
            case 'stage':
            case 'set':
            case 'unset':
            case 'count':
            case 'ask':
            case 'askNumber':
            case 'askCode':
            case 'draw':
            case 'copy':
            case 'list':
            case 'take':
            case 'grid':
            case 'remember':
            case 'definition':
                run.push(node)
                break
            case 'choice': {
                flushRun()
                const shown = node.options.filter(option => option.timeout !== true).map(option => `› ${shortText(option.text, 30)}`)
                const lines = shown.length > MAXIMUM_OPTIONS_SHOWN ? [...shown.slice(0, MAXIMUM_OPTIONS_SHOWN), '…'] : shown

                blocks.push(
                    single({
                        id: `${documentId}/${node.id}`,
                        kind: 'choice',
                        label: words.choice(layout.decisionNames.get(node.decisionId) ?? '?'),
                        lines,
                        documentId,
                        nodeId: node.id,
                    }),
                )
                break
            }
            case 'ending':
                flushRun()
                blocks.push(
                    single(
                        {
                            id: `${documentId}/${node.id}`,
                            kind: 'ending',
                            label: `★ ${layout.endingNames.get(node.endingId) ?? '?'}`,
                            lines: [],
                            documentId,
                            nodeId: node.id,
                        },
                        true,
                    ),
                )
                break
            case 'break':
                flushRun()
                blocks.push(
                    single(
                        { id: `${documentId}/${node.id}`, kind: 'break', label: words.outOfTheLoop, lines: [], documentId, nodeId: node.id },
                        true,
                    ),
                )
                break
            case 'play': {
                flushRun()
                const id = `${documentId}/${node.id}`
                // Named after the scene it plays once the scenes are laid out.
                const block = single({ id, kind: 'play', label: '▷', lines: [], documentId, nodeId: node.id })

                blocks.push({ ...block, plays: [{ boxId: id, sceneId: node.sceneId }] })
                break
            }
            case 'loop': {
                flushRun()
                const body = layoutNodes(node.nodes, documentId, layout)
                const header = LINE_HEIGHT + PADDING
                const width = body.width + 2 * PADDING
                const frame: GraphBox = {
                    id: `${documentId}/${node.id}`,
                    kind: 'loop',
                    x: 0,
                    y: 0,
                    width,
                    height: header + body.height + 2 * PADDING,
                    label: `↻ ${words.loop}`,
                    lines: [],
                    documentId,
                    nodeId: node.id,
                }
                const inner = shifted(body, PADDING, header + PADDING)
                const left = PADDING / 2

                blocks.push({
                    width,
                    height: frame.height,
                    boxes: [frame, ...inner.boxes],
                    edges: [
                        ...inner.edges,
                        // The way back: from the end of the body to its start.
                        {
                            kind: 'back',
                            points: [
                                { x: PADDING + body.centre, y: header + PADDING + body.height },
                                { x: left, y: header + PADDING + body.height },
                                { x: left, y: header + PADDING },
                                { x: PADDING + body.centre, y: header + PADDING },
                            ],
                        },
                    ],
                    centre: width / 2,
                    stops: false,
                    plays: inner.plays,
                })
                break
            }
            case 'condition': {
                flushRun()
                blocks.push(layoutCondition(node, documentId, layout))
                break
            }
            case 'walk':
                flushRun()
                blocks.push(layoutWalk(node, documentId, layout))
                break
        }
    }
    flushRun()
    return stack(blocks)
}

function layoutCondition(node: Extract<StoredNode, { type: 'condition' }>, documentId: string, layout: Layout): Block {
    const { project, words } = layout
    const conditions = node.branches.map(branch => branch.condition === null ? null : describeCondition(branch.condition, project))
    const head = single({
        id: `${documentId}/${node.id}`,
        kind: 'fork',
        label: words.ifCondition(conditions[0] ?? ''),
        lines: [],
        documentId,
        nodeId: node.id,
    })
    const hasElse = conditions.includes(null)
    const lanes = node.branches.map((branch, index) => {
        const condition = conditions[index] ?? null
        const label = condition === null ? words.otherwise : index === 0 ? words.ifCondition(condition) : words.elseIf(condition)
        const title = single({
            id: `${documentId}/${node.id}/${branch.id}`,
            kind: 'branch',
            label: shortText(label, 36),
            lines: [],
            documentId,
            nodeId: node.id,
            conditionId: node.id,
            branchId: branch.id,
            isElse: condition === null,
        })
        const body = layoutNodes(branch.nodes, documentId, layout)

        return branch.nodes.length === 0 ? title : stack([title, body])
    })

    return forked(head, lanes, hasElse)
}

/**
 * A walk: its box, linked to the scenes its dungeon's marks and every step play, forking into its ways out, the story going on
 * under them once the party leaves by one.
 */
function layoutWalk(node: StoredWalk, documentId: string, layout: Layout): Block {
    const { project, words } = layout
    const dungeon = dungeonsOf(project).find(candidate => candidate.id === node.dungeonId)
    const id = `${documentId}/${node.id}`
    const head = single({ id, kind: 'walk', label: shortText(words.walk(dungeon?.name ?? '?')), lines: [], documentId, nodeId: node.id })
    const played = [...dungeon?.marks ?? [], ...dungeon?.everyStep === undefined ? [] : [dungeon.everyStep]]
    const sceneIds = new Set(played.flatMap(mark => mark.sceneId ?? []))
    const wayOutIds = new Set((dungeon?.marks ?? []).flatMap(mark => mark.wayOutValueId ?? []))
    const values = project.decisions.find(decision => decision.id === dungeon?.decisionId)?.values ?? []
    const lanes = [...wayOutIds].map(valueId => single({
        id: `${id}/${valueId}`,
        kind: 'wayOut',
        label: shortText(words.wayOut(values.find(value => value.id === valueId)?.name ?? '?'), 36),
        lines: [],
        documentId,
        nodeId: node.id,
    }))
    const block = lanes.length === 0 ? head : forked(head, lanes, true)

    return { ...block, plays: [...sceneIds].map(sceneId => ({ boxId: id, sceneId })) }
}

/** The map of the story: its chapters in playing order on the left, its scenes in a column on the right. */
export function layOutStoryGraph(
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    scenes: readonly ChapterDocument[],
    words: GraphWords,
): StoryGraph {
    const layout: Layout = {
        project,
        decisionNames: new Map(project.decisions.map(decision => [decision.id, decision.name])),
        endingNames: new Map(project.endings.map(ending => [ending.id, ending.name])),
        words,
    }
    const titleWords: DocumentTitleWords = { sceneLabel: ({ title: sceneTitle }) => words.scene(String(sceneTitle)), untitledChapter: words.untitledChapter }
    const documentBlock = (document: ChapterDocument, kind: 'chapter' | 'scene') => {
        const title = documentTitle(document, kind === 'scene', titleWords)
        const lines = document.condition === undefined ? [] : [shortText(words.onlyIf(describeCondition(document.condition, project)), 36)]
        const header = single({ id: document.id, kind, label: shortText(title), lines, documentId: document.id, nodeId: null })

        return document.nodes.length === 0 ? header : stack([header, layoutNodes(document.nodes, document.id, layout)])
    }
    // Chapters follow one another: a chapter whose routes all end still hands over to the next, for other routes.
    const story = stack(chapters.map(chapter => ({ ...documentBlock(chapter, 'chapter'), stops: false })))
    const sceneColumn = stack(scenes.map(scene => ({ ...documentBlock(scene, 'scene'), stops: true })))
    const sceneX = story.width + COLUMN_GAP * 3
    const placedScenes = shifted(sceneColumn, sceneX, 0)
    const boxes = [...story.boxes, ...placedScenes.boxes]
    const edges = [...story.edges, ...placedScenes.edges]
    const boxesById = new Map(boxes.map(box => [box.id, box]))

    for (const play of [...story.plays, ...placedScenes.plays]) {
        const from = boxesById.get(play.boxId)
        const to = boxesById.get(play.sceneId)

        if (from !== undefined && to !== undefined) {
            if (from.kind === 'play') {
                from.label = `▷ ${to.label}`
            }
            edges.push({ kind: 'play', points: [{ x: from.x + from.width, y: from.y + from.height / 2 }, { x: to.x, y: to.y + to.height / 2 }] })
        }
    }
    return {
        boxes,
        edges,
        width: scenes.length === 0 ? story.width : sceneX + sceneColumn.width,
        height: Math.max(story.height, sceneColumn.height),
    }
}
