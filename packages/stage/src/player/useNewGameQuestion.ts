import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

/** The question asked before a new game. In a story to be continued, the autosave is where the next chapters take the story on. */
export function newGameQuestionText(isToBeContinued: boolean, messages: Pick<Messages['player'], 'confirmNewGame' | 'confirmNewGameToBeContinued'>): string {
    return isToBeContinued ? messages.confirmNewGameToBeContinued : messages.confirmNewGame
}

export interface NewGameQuestionDependencies {
    step: () => PlayerStep
    /** A game missing chapters goes on in them: its end without an ending is to be continued. */
    isMissingChapters: () => boolean
    /** What the profile keeps and the last autosave, being written: the new game waits for them. */
    pendingWrites: () => Promise<unknown>
    /** Whether the player is closing, which starts no new game. */
    isLeaving: () => boolean
    /** Starts the game again from its start, once the player said yes. */
    startNewGame: () => void
    /** Hands the focus to the question asked, once shown. */
    focusQuestion: () => void
    /** Hands the focus back to the button that asked, once the question is gone. */
    focusAsker: () => void
}

export interface NewGameQuestion {
    /** The end screen asks whether to start a new game. Inputs wait for the answer. */
    readonly isConfirmingNewGame: Readonly<Ref<boolean>>
    /** The end reached is no ending: the story goes on in chapters still to come. */
    readonly isToBeContinued: ComputedRef<boolean>
    /** Asks first, then, asked again, starts the new game. */
    startNewGame: () => Promise<void>
    cancelNewGame: () => Promise<void>
}

/**
 * The end screen's New game. It always asks first, because a new game replaces the autosave. The
 * player may want to come back to this end from it, or, when the story is to be continued, to go on
 * from it once the next chapters are out.
 */
export function useNewGameQuestion(dependencies: NewGameQuestionDependencies): NewGameQuestion {
    const isConfirmingNewGame = ref(false)
    /** A second yes while the first waits for the writing starts no second game. */
    let isStartingNewGame = false

    const isToBeContinued = computed(() => {
        const step = dependencies.step()

        return step.type === 'end' && step.endingId === null && dependencies.isMissingChapters()
    })

    /**
     * Once what the profile keeps is written, and the last autosave, the game starts again with no
     * save, as from the library: its lasting values carry over as they always do.
     */
    async function startNewGame() {
        if (!isConfirmingNewGame.value) {
            isConfirmingNewGame.value = true
            // The question takes the focus on Cancel, which reads it out: the key that asked cannot also answer.
            await nextTick()
            dependencies.focusQuestion()
            return
        }

        if (isStartingNewGame) {
            return
        }
        isStartingNewGame = true
        isConfirmingNewGame.value = false
        await dependencies.pendingWrites()

        if (!dependencies.isLeaving()) {
            dependencies.startNewGame()
        }
    }

    async function cancelNewGame() {
        isConfirmingNewGame.value = false
        await nextTick()
        dependencies.focusAsker()
    }

    watch(dependencies.step, () => {
        isConfirmingNewGame.value = false
    })

    return { isConfirmingNewGame, isToBeContinued, startNewGame, cancelNewGame }
}
