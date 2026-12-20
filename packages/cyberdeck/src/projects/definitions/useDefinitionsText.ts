import { definitionLine, definitionsText, indexNames, knownNamesFor, previewDefinitions, type DefinitionKind } from '@cyberdeck/core'
import { computed, ref, watch } from 'vue'
import { vocabularyOf } from '../../editing/tagText'
import { problemLines } from '../session/problemLines'
import type { DefinitionsDependencies } from './definitionsDependencies'

/**
 * The definitions of no chapter, edited as text: the draft, its problems as it is typed, saving it,
 * undoing its changes, and a declaration written at its end.
 */
export function useDefinitionsText(dependencies: DefinitionsDependencies) {
    const { open, project, scenes, documents, act, layout, messages } = dependencies

    const storedText = computed(() => definitionsText(project.value, documents.value))
    /** The text as last stored, which the draft started from: it differs from it once the author types. */
    const baseText = ref(storedText.value)
    const draft = ref(storedText.value)
    const isChanged = computed(() => draft.value !== baseText.value)

    // Saved, moved or changed elsewhere: the text follows, unless the author is changing it.
    watch(storedText, text => {
        if (!isChanged.value) {
            draft.value = text
        }
        baseText.value = text
    })
    /** Worked out once for the project as stored, not on every key typed. */
    const places = computed(() => ({ documents: documents.value, words: dependencies.words() }))
    const knownNames = computed(() => knownNamesFor(project.value, places.value))
    const allNames = computed(() => indexNames(project.value, documents.value))
    const preview = computed(() =>
        previewDefinitions(draft.value, project.value, places.value, layout, {
            baseText: baseText.value,
            knownNames: knownNames.value,
            index: allNames.value,
        }))
    const problems = computed(() => problemLines(preview.value.problems, dependencies.describeProblem, dependencies.lineLabel))
    const hasErrors = computed(() => preview.value.hasErrors)
    const vocabulary = computed(() => vocabularyOf(project.value, scenes.value, documents.value))

    function edit(text: string) {
        draft.value = text
    }

    function undoChanges() {
        draft.value = baseText.value
    }

    async function save() {
        if (preview.value.hasErrors || !isChanged.value) {
            return
        }
        const saved = preview.value

        if (await act(() => open.saveDefinitions(saved), () => messages().definitionsSaved)) {
            draft.value = storedText.value
            baseText.value = storedText.value
        }
    }

    /** A name declared nowhere gets its declaration written at the end of the text, to save or change first. */
    function appendDeclaration(kind: DefinitionKind, definedId: string) {
        const line = definitionLine(project.value, kind, definedId)

        if (line !== null) {
            draft.value = draft.value.trim() === '' ? line : `${draft.value.replace(/\n+$/, '')}\n${line}`
        }
    }

    return {
        draft: computed(() => draft.value),
        isChanged,
        hasErrors,
        problems,
        vocabulary,
        allNames,
        edit,
        undoChanges,
        save,
        appendDeclaration,
    }
}
