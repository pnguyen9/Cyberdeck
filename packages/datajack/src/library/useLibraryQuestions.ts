import { ref, shallowReadonly } from 'vue'
import type { QuestionAction } from './questionAction'

/** A question a game's panel asks, with the game it asks about. */
export interface AskedQuestion {
    gameId: string
    action: QuestionAction
}

/**
 * The questions the library asks before what cannot be undone: one game's removal, restart over its
 * autosave or erasing, on its panel; and erasing what Datajack keeps, under the games.
 */
export function useLibraryQuestions() {
    /** The game whose removal, restart over an autosave, or erasing waits for confirmation. */
    const confirming = ref<AskedQuestion | null>(null)
    /** Erasing what Datajack keeps waits for the player to say what. */
    const isConfirmingErase = ref(false)

    /** The question a game's panel asks, null when it asks none. */
    function questionFor(gameId: string): QuestionAction | null {
        return confirming.value?.gameId === gameId ? confirming.value.action : null
    }

    function ask(gameId: string, action: QuestionAction) {
        confirming.value = { gameId, action }
    }

    function cancelQuestion() {
        confirming.value = null
    }

    function askEraseAll(asked: boolean) {
        isConfirmingErase.value = asked
    }

    return {
        confirming: shallowReadonly(confirming),
        isConfirmingErase: shallowReadonly(isConfirmingErase),
        questionFor,
        ask,
        cancelQuestion,
        askEraseAll,
    }
}

export type LibraryQuestions = ReturnType<typeof useLibraryQuestions>
