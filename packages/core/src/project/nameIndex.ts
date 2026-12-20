import { dungeonsOf } from '../format/dungeons'
import { decisionsNamingCards } from '../format/foeCounters'
import { alwaysStops, readingFlow } from '../format/readingFlow'
import type { ChapterDocument, ProjectDocument, StoredNode } from '../format/storyFormat'
import { commandsOf, flattenStoredNodes } from '../format/storyNodes'
import { decisionChoosingPicture } from '../format/valueTags'
import { isPropertyAlone } from '../format/textStyles'
import { storyboardEntries } from '../storyboard/storyboard'
import type { StoryWords } from '../storyboard/storyWords'
import { required } from '../shared/required'
import { nameKey, recordNodeUses, useRecorders, type IndexedName, type NameKind } from './nameUses'

export type { IndexedName, NameKind, NameUse, UseRole } from './nameUses'

/**
 * Every name of a project and every place it is used: what the Index lists, what "In this view"
 * shows of the cards on screen, and what tells an edit which values are still needed elsewhere.
 */

/** The story as it plays: what no path reaches, the loops nothing leaves, and whether each scene always ends. */
export interface StoryFlow {
    unreachableIds: ReadonlySet<string>
    endlessLoopIds: ReadonlySet<string>
    /** Whether a `[play]` never comes back, its scene always ending. */
    playStops: (play: StoredNode) => boolean
}

/** Over the whole story: an ending in one chapter can leave the next one unread, a scene that always ends what follows its plays. */
export function storyFlow(chapters: readonly ChapterDocument[], scenes: readonly ChapterDocument[]): StoryFlow {
    const scenesById = new Map(scenes.map(scene => [scene.id, scene]))
    const stopsById = new Map<string, boolean>()
    const playStops = (play: StoredNode): boolean => {
        const sceneId = play.type === 'play' ? play.sceneId : ''

        if (!stopsById.has(sceneId)) {
            // The import refuses scenes playing themselves. If one were there, it is taken to come back.
            stopsById.set(sceneId, false)
            const scene = scenesById.get(sceneId)

            stopsById.set(sceneId, scene !== undefined && alwaysStops(scene.nodes, playStops))
        }
        return required(stopsById.get(sceneId))
    }
    const flow = readingFlow(chapters.map(chapter => chapter.nodes), {
        scenes: scenes.map(scene => scene.nodes),
        playStops,
        conditionalChapters: new Set(chapters.flatMap((chapter, index) => chapter.condition === undefined ? [] : [index])),
    })

    return {
        unreachableIds: new Set([...flow.unreachable].map(node => node.id)),
        endlessLoopIds: new Set([...flow.endlessLoops].map(node => node.id)),
        playStops,
    }
}

/** Every decision, counter, memory, ending, style, scene and dungeon of the project, in the project's order, each with its uses in the documents. */
export function indexNames(project: ProjectDocument, documents: readonly ChapterDocument[]): IndexedName[] {
    const names = new Map<string, IndexedName>()
    const add = (kind: NameKind, entries: readonly { id: string; name: string }[]) =>
        entries.forEach(entry => names.set(nameKey(kind, entry.id), { kind, id: entry.id, name: entry.name, uses: [] }))

    add('decision', project.decisions)
    add('counter', project.counters)
    add('memory', project.memories)
    add('ending', project.endings)
    add('style', project.styles)
    add(
        'scene',
        documents.filter(document => project.sceneOrder.includes(document.id)).map(scene => ({ id: scene.id, name: scene.title ?? '' })),
    )
    add('dungeon', dungeonsOf(project))
    const recorderAt = useRecorders(project, names)

    for (const document of documents) {
        if (document.condition !== undefined) {
            recorderAt(document.id, null).tested(document.condition)
        }

        for (const node of flattenStoredNodes(document.nodes)) {
            const recorder = recorderAt(document.id, node.id)

            // A picture, a foe brought in or a card aimed at, chosen by a decision's value, shows that value.
            const valueDecisionIds = [
                ...commandsOf(node).map(command => command.type === 'addFoe' ? command.byValue?.decisionId : decisionChoosingPicture(command)),
                ...decisionsNamingCards(node),
            ]

            for (const decisionId of new Set(valueDecisionIds)) {
                if (decisionId !== undefined && decisionId !== null) {
                    recorder.use('decision', decisionId, 'shown')
                }
            }
            recordNodeUses(node, recorder)
        }
    }
    return [...names.values()]
}

/**
 * Where a declared decision, counter or style lives:
 * - in a chapter, at its definition node;
 * - in the project's definitions;
 * - nowhere, when it is made by use alone.
 */
export type DefinitionHome = { type: 'chapter'; documentId: string; nodeId: string } | { type: 'definitions' } | { type: 'implicit' }

export function homeOf(name: IndexedName, project: ProjectDocument): DefinitionHome {
    const declared = name.uses.find(entry => entry.role === 'declared')

    if (declared !== undefined && declared.nodeId !== null) {
        return { type: 'chapter', documentId: declared.documentId, nodeId: declared.nodeId }
    }
    const definition = name.kind === 'decision' ? project.decisions.find(decision => decision.id === name.id)
        : name.kind === 'counter' ? project.counters.find(counter => counter.id === name.id)
            : project.styles.find(style => style.id === name.id)
    const isNamedAfterProperty = definition !== undefined && 'properties' in definition && isPropertyAlone(definition)

    return definition?.implicit === true || isNamedAfterProperty ? { type: 'implicit' } : { type: 'definitions' }
}

/**
 * Labels of the places of a chapter or scene, as the storyboard numbers them: `page 7a`,
 * `choice 6`, and for what lies between cards, `after 7a` or `at the start`.
 */
export function placeLabels(
    document: ChapterDocument,
    project: ProjectDocument,
    words: StoryWords,
): Map<string, string> {
    const labels = new Map<string, string>()
    let lastNumber: string | null = null

    for (const entry of storyboardEntries(document, project, { words })) {
        if (entry.type === 'card') {
            labels.set(entry.node.id, entry.node.type === 'page' ? words.page(entry.number) : words.choice(entry.number))
            lastNumber = entry.number
        } else if (!labels.has(entry.node.id)) {
            labels.set(entry.node.id, lastNumber === null ? words.atTheStart : words.after(lastNumber))
        }
    }
    return labels
}

/**
 * Says where a place is, such as `Rooftop · page 7a`, or the chapter alone for its
 * `[only if]`. The labels of a chapter are made the first time one of its places is asked for.
 */
export function placeDescriber(
    documents: readonly ChapterDocument[],
    project: ProjectDocument,
    words: StoryWords,
): (documentId: string, nodeId: string | null) => string {
    const labelsByDocument = new Map<string, Map<string, string>>()

    return (documentId, nodeId) => {
        const document = documents.find(candidate => candidate.id === documentId)

        if (document === undefined) {
            return '?'
        }

        if (nodeId === null) {
            return documentLabel(document, project, words)
        }

        if (!labelsByDocument.has(documentId)) {
            labelsByDocument.set(documentId, placeLabels(document, project, words))
        }
        return `${documentLabel(document, project, words)} · ${labelsByDocument.get(documentId)?.get(nodeId) ?? ''}`
    }
}

/** `Rooftop`, `Scene: Caught`, `Untitled chapter`: the chapter's title, a scene's with its label. */
function documentLabel(document: ChapterDocument, project: ProjectDocument, words: StoryWords): string {
    return project.sceneOrder.includes(document.id) ? words.scene(document.title ?? '') : document.title ?? words.untitledChapter
}
