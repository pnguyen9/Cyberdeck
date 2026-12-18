import { placeDescriber } from '@cyberdeck/core'
import { computed, ref } from 'vue'
import type { DefinitionsDependencies } from './definitionsDependencies'
import { useDefinitionEntries, type ImplicitDefinition } from './useDefinitionEntries'
import { useDefinitionsText } from './useDefinitionsText'
import { useStylesCss } from './useStylesCss'

/**
 * The decisions, counters and styles of the project: those of no chapter, edited here as text, the
 * CSS of the styles, the chapters' title cards, and the definitions a chapter declares, or that
 * choices or `[add]` made, listed with where they are. Nothing written is thrown away unasked.
 */
/** What the unsaved changes are, as the question about them names it. */
function changedPart(definitionsChanged: boolean, cssChanged: boolean): 'both' | 'definitions' | 'css' {
    if (definitionsChanged && cssChanged) return 'both'
    return definitionsChanged ? 'definitions' : 'css'
}

export function useDefinitionsTab(dependencies: DefinitionsDependencies) {
    const { open, project, documents, act, messages } = dependencies

    const placeOf = computed(() => placeDescriber(documents.value, project.value, dependencies.words()))
    const definitionsText = useDefinitionsText(dependencies)
    const stylesCss = useStylesCss(dependencies, placeOf)
    const entries = useDefinitionEntries(dependencies, definitionsText.allNames, placeOf)
    const { isChanged, hasErrors } = definitionsText
    const { isCssChanged, isCssTooLong } = stylesCss
    const hasChanges = computed(() => isChanged.value || isCssChanged.value)

    /** What waits for the author to save or drop the changes. */
    const pending = ref<{ run: () => void } | null>(null)
    const isAsking = computed(() => pending.value !== null)
    const unsavedQuestion = computed(() => messages().unsavedChanges[changedPart(isChanged.value, isCssChanged.value)])
    const canSaveAll = computed(() => !hasErrors.value && !isCssTooLong.value)

    /** Holds `run` until the author saves or drops the changes. */
    function ask(run: () => void) {
        pending.value = { run }
    }

    /** Cancelling in the text asks what to do with its changes, and then does nothing more. */
    function cancelEditing() {
        if (isChanged.value) {
            ask(() => {})
        }
    }

    function keepEditing() {
        pending.value = null
    }

    async function answerSave() {
        const waiting = pending.value

        await definitionsText.save()
        await stylesCss.saveCss()

        if (!hasChanges.value) {
            pending.value = null
            waiting?.run()
        }
    }

    function answerDiscard() {
        const waiting = pending.value

        definitionsText.undoChanges()
        stylesCss.undoCssChanges()
        pending.value = null
        waiting?.run()
    }

    async function showTitleCards(isShown: boolean) {
        await act(() => open.setChapterTitleCards(isShown), () => isShown ? messages().titleCardsShown : messages().titleCardsHidden)
    }

    function declare(entry: ImplicitDefinition) {
        definitionsText.appendDeclaration(entry.kind, entry.definedId)
    }

    return {
        ...definitionsText,
        ...stylesCss,
        ...entries,
        hasChanges,
        isAsking,
        unsavedQuestion,
        canSaveAll,
        ask,
        cancelEditing,
        keepEditing,
        answerSave,
        answerDiscard,
        showTitleCards,
        declare,
    }
}
