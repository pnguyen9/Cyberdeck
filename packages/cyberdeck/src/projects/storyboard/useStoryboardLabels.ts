import {
    describeCondition,
    dungeonsOf,
    type ChapterDocument,
    type LevelElement,
    type NameKind,
    type ProjectDocument,
    type StoredCondition,
    type StoredWalk,
    type StoryboardLevel,
} from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { computed, type Ref } from 'vue'
import { summariseUses } from '../session/nameUses'
import { blockTitle, cardFace, type CardFace, type CardFaceWords } from './cardText'
import { documentTitle, type DocumentTitleWords } from './documentTitle'
import type { ShortcutId } from '../../shortcuts/shortcuts'
import {
    addPageLabel,
    inspectorContent,
    namesInView as namesInViewOf,
    stagingOf as stagingOfEntry,
    type InspectorContent,
    type InspectorWording,
} from './storyboardInspector'
import { treeRows, type TreeRow, type TreeWords } from './storyTree'
import { walkMap, type WalkMap } from './walkMap'
import type { EditableEntry } from './storyboardTypes'
import type { StoryboardBoard } from './useStoryboardBoard'
import type { StoryboardEditing } from './useStoryboardEditing'
import type { Messages } from '../../i18n/messages'

/** The look's colours, readable on its background, one for each branch letter in turn. */
export const BRANCH_COLORS: readonly string[] = [
    'var(--look-teal)',
    'var(--look-amber)',
    'var(--look-violet)',
    'var(--look-rose)',
    'var(--look-lime)',
    'var(--look-blue)',
]

/** A branch's colour, from the last letter of its name (`a`, `ab`, …). Undefined for the chapter's own list. */
export function branchColor(branch: string): string | undefined {
    const letter = branch.at(-1)

    return letter === undefined ? undefined : BRANCH_COLORS[(letter.charCodeAt(0) - 97) % BRANCH_COLORS.length]
}

/** The storyboard's messages that word the grid's cards, the tree, the toolbar, the panel's content, staging and add button, and the names in view. */
export type StoryboardLabelsMessages = CardFaceWords & TreeWords & InspectorWording['words'] & Pick<
    Messages['storyboard'],
    | 'inlineStaging'
    | 'memoryUses'
    | 'counterUses'
    | 'everyPlaceInIndex'
    | 'scene'
    | 'chapter'
    | 'textViewChapter'
    | 'textViewBlock'
    | 'writeFirstPage'
    | 'writePageHere'
    | 'addPageAfter'
>

export interface StoryboardLabelsDependencies {
    project: Readonly<Ref<ProjectDocument>>
    chapters: Readonly<Ref<readonly ChapterDocument[]>>
    scenes: Readonly<Ref<readonly ChapterDocument[]>>
    board: Pick<
        StoryboardBoard,
        | 'chapter'
        | 'isScene'
        | 'view'
        | 'blockId'
        | 'addPlace'
        | 'entriesById'
        | 'focusedId'
        | 'selectedIds'
        | 'unreachableIds'
        | 'focusedEntry'
        | 'focusedBlock'
        | 'isEmptySlot'
    >
    editing: Pick<StoryboardEditing, 'editingId'>
    locale: () => Locale
    keysOf: (actionId: ShortcutId) => string
    messages: () => StoryboardLabelsMessages
    common: () => DocumentTitleWords & Pick<Messages['common'], 'pageCount'>
    /** The kinds of names as the Index heads them, which a name's tooltip in the panel says. */
    indexKinds: () => Messages['index']['kindLabels']
}

/** A chapter or a scene the toolbar's picker offers, by its title. */
export interface DocumentChoice {
    id: string
    title: string
}

/** A block of the path above the grid, as the path names it. */
export type PathEntry = StoryboardLevel['path'][number]

/** A decision, counter or memory the cards in view use, as the panel lists it. */
export interface NameInView {
    key: string
    kind: NameKind
    id: string
    name: string
    /** Its uses in view, after its kind for a memory or a counter: `memory · set · tested`. */
    usesText: string
    /** The tooltip of its link to the Index. */
    indexTitle: string
}

export type StoryboardLabels = ReturnType<typeof useStoryboardLabels>

/** What the storyboard's cards and panel write in place of identifiers: names, conditions, colours and the names in view. */
export function useStoryboardLabels(dependencies: StoryboardLabelsDependencies) {
    const { project, chapters, scenes, board, editing, locale, keysOf, messages, common, indexKinds } = dependencies
    const { chapter, isScene, view, blockId, addPlace } = board

    /** Names by identifier, looked up for every card the grid draws. */
    const characterNames = computed(() => new Map(project.value.characters.map(character => [character.id, character.name])))
    const decisionsById = computed(() => new Map(project.value.decisions.map(decision => [decision.id, decision])))

    const speakerName = (speakerId: string | null) => speakerId === null ? null : characterNames.value.get(speakerId) ?? null
    const conditionText = (condition: StoredCondition) => describeCondition(condition, project.value)
    const decisionName = (decisionId: string) => decisionsById.value.get(decisionId)?.name ?? '?'
    const valueName = (decisionId: string, valueId: string) =>
        decisionsById.value.get(decisionId)?.values.find(value => value.id === valueId)?.name ?? '?'
    const dungeonsById = computed(() => new Map(dungeonsOf(project.value).map(dungeon => [dungeon.id, dungeon])))
    const walkMapOf = (walk: StoredWalk): { dungeon: string; map: WalkMap } | null => {
        const dungeon = dungeonsById.value.get(walk.dungeonId)

        return dungeon === undefined ? null : { dungeon: dungeon.name, map: walkMap(dungeon, walk.from?.letter ?? null) }
    }
    const stagingOf = (entry: EditableEntry) => stagingOfEntry(entry, project.value, (command, textBefore) => messages().inlineStaging({ command, textBefore }))

    /** A name's uses, after its kind for a memory or a counter. */
    function usesTextOf(kind: NameKind, uses: string): string {
        if (kind === 'memory') {
            return messages().memoryUses({ uses })
        }
        return kind === 'counter' ? messages().counterUses({ uses }) : uses
    }

    /** In the grid, the names used inside the block opened. Otherwise, the whole chapter's. */
    const namesInView = computed((): NameInView[] => {
        if (chapter.value === null) {
            return []
        }
        return namesInViewOf(chapter.value, project.value, view.value === 'grid' ? blockId.value : null).map(({ name, uses }) => ({
            key: `${name.kind}:${name.id}`,
            kind: name.kind,
            id: name.id,
            name: name.name,
            usesText: usesTextOf(name.kind, summariseUses(name, uses, project.value, locale())),
            indexTitle: messages().everyPlaceInIndex({ kind: indexKinds()[name.kind] }),
        }))
    })

    /**
     * The toolbar's words: what is shown, a chapter or a scene, what the text view holds, the chapter or the block opened,
     * and the chapters and scenes its picker offers.
     */
    const toolbarLabels = computed(() => ({
        documentKind: isScene.value ? messages().scene : messages().chapter,
        textViewNote: blockId.value === null ? messages().textViewChapter : messages().textViewBlock,
        chapters: chapters.value.map((candidate): DocumentChoice => ({ id: candidate.id, title: documentTitle(candidate, false, common()) })),
        scenes: scenes.value.map((candidate): DocumentChoice => ({ id: candidate.id, title: candidate.title ?? '' })),
    }))

    /** What a card of the grid shows, every word ready. */
    const cardFaceOf = (element: LevelElement): CardFace => cardFace(element, {
        words: messages(),
        pageCount: count => common().pageCount({ count }),
        speakerName,
        decisionName,
        conditionText,
        branchColor,
        walkMapOf,
    })
    /** A block of the path above the grid: a loop's word, or its condition. */
    const pathTitleOf = (entry: PathEntry) => blockTitle(entry.kind, entry.text, messages())
    /** The panel's add button, worded for where the page goes. */
    const addPageText = computed(() => addPageLabel(addPlace.value, messages()))
    /** What the panel shows of the focus, worded. */
    const panelContent = computed((): InspectorContent => inspectorContent(
        { focusedEntry: board.focusedEntry.value, focusedBlock: board.focusedBlock.value, isEmptySlot: board.isEmptySlot.value },
        {
            words: messages(),
            pageCount: count => common().pageCount({ count }),
            labels: { speakerName, decisionName, valueName, conditionText, stagingOf },
            keysOf,
        },
    ))
    /** The chapter shown as the tree draws it, empty without a chapter. */
    const chapterTree = computed((): TreeRow[] => chapter.value === null ? [] : treeRows(chapter.value.nodes, {
        entriesById: board.entriesById.value,
        state: {
            focusedId: board.focusedId.value,
            selectedIds: board.selectedIds.value,
            editingId: editing.editingId.value,
            unreachableIds: board.unreachableIds.value,
        },
        labels: { speakerName, decisionName, conditionText, branchColor },
        words: messages(),
    }))

    return {
        branchColor,
        speakerName,
        conditionText,
        decisionName,
        valueName,
        walkMapOf,
        stagingOf,
        namesInView,
        toolbarLabels,
        cardFaceOf,
        pathTitleOf,
        addPageText,
        panelContent,
        chapterTree,
    }
}
