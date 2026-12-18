import { describeCondition, type NameKind, type ProjectDocument, type StoredCondition } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { computed, type Ref } from 'vue'
import { summariseUses } from '../session/nameUses'
import { namesInView as namesInViewOf, stagingOf as stagingOfEntry } from './storyboardInspector'
import type { EditableEntry } from './storyboardTypes'
import type { StoryboardBoard } from './useStoryboardBoard'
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

/** The storyboard's messages that word the panel's staging and the names in view. */
export type StoryboardLabelsMessages = Pick<
    Messages['storyboard'],
    'inlineStaging' | 'memoryUses' | 'counterUses' | 'scene' | 'chapter' | 'textViewChapter' | 'textViewBlock'
>

export interface StoryboardLabelsDependencies {
    project: Readonly<Ref<ProjectDocument>>
    board: Pick<StoryboardBoard, 'chapter' | 'isScene' | 'view' | 'blockId'>
    locale: () => Locale
    messages: () => StoryboardLabelsMessages
}

/** A decision, counter or memory the cards in view use, as the panel lists it. */
export interface NameInView {
    key: string
    kind: NameKind
    id: string
    name: string
    /** Its uses in view, after its kind for a memory or a counter: `memory · set · tested`. */
    usesText: string
}

export type StoryboardLabels = ReturnType<typeof useStoryboardLabels>

/** What the storyboard's cards and panel write in place of identifiers: names, conditions, colours and the names in view. */
export function useStoryboardLabels(dependencies: StoryboardLabelsDependencies) {
    const { project, board, locale, messages } = dependencies
    const { chapter, isScene, view, blockId } = board

    /** Names by identifier, looked up for every card the grid draws. */
    const characterNames = computed(() => new Map(project.value.characters.map(character => [character.id, character.name])))
    const decisionsById = computed(() => new Map(project.value.decisions.map(decision => [decision.id, decision])))

    const speakerName = (speakerId: string | null) => speakerId === null ? null : characterNames.value.get(speakerId) ?? null
    const conditionText = (condition: StoredCondition) => describeCondition(condition, project.value)
    const decisionName = (decisionId: string) => decisionsById.value.get(decisionId)?.name ?? '?'
    const valueName = (decisionId: string, valueId: string) =>
        decisionsById.value.get(decisionId)?.values.find(value => value.id === valueId)?.name ?? '?'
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
        }))
    })

    /** The toolbar's words: what is shown, a chapter or a scene, and what the text view holds, the chapter or the block opened. */
    const toolbarLabels = computed(() => ({
        documentKind: isScene.value ? messages().scene : messages().chapter,
        textViewNote: blockId.value === null ? messages().textViewChapter : messages().textViewBlock,
    }))

    return { branchColor, speakerName, conditionText, decisionName, valueName, stagingOf, namesInView, toolbarLabels }
}
