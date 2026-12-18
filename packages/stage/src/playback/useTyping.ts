import { computed, onScopeDispose, ref, type ComputedRef, type Ref } from 'vue'
import { splitAtFirstWait, totalWaitMillisecondsOf, type StageCommand, type StageState, type StoredPage, type StoryRuntime } from '@cyberdeck/core'
import type { ScheduledTask, Scheduler } from '../ports/timers'

export interface TypingDependencies {
    runtime: StoryRuntime
    scheduler: Scheduler
    /** Runs a runtime action and shows its new state. */
    act: (action: () => void) => void
    page: Readonly<Ref<StoredPage | null>>
    /** Characters a second. 0 shows each page whole at once. */
    textSpeed: () => number
    isVideoPlaying: () => boolean
    /** Each time a page starts typing, once its first step is under way. */
    onStarted: () => void
}

export interface Typing {
    /** How many characters of the page are typed so far. */
    readonly visibleLength: Readonly<Ref<number>>
    readonly isTypingComplete: ComputedRef<boolean>
    startTyping: () => void
    showWholePage: () => void
    /** A video holds the text back. */
    pauseTyping: () => void
    /** The video over, the text it held back goes on. */
    resumeTyping: () => void
}

/**
 * The page typed letter by letter. The tags written in the text play as their letter is reached.
 * `[wait]` and the animations the text waits for pause it, and a video reached in it holds it.
 */
export function useTyping(dependencies: TypingDependencies): Typing {
    const { runtime, scheduler, act, page } = dependencies
    const visibleLength = ref(0)
    const isTypingComplete = computed(() => page.value !== null && visibleLength.value >= page.value.text.length)
    let typing: ScheduledTask | undefined

    function totalWaitOf(commands: readonly StageCommand[], stageBefore: StageState): number {
        return totalWaitMillisecondsOf(commands, stageBefore, runtime.context)
    }

    /** Starts the text once the animations the page waits for are over. */
    function startTyping() {
        typing?.cancel()
        visibleLength.value = 0

        if (dependencies.isVideoPlaying()) {
            return
        }
        const delayMilliseconds = totalWaitOf(splitAtFirstWait(page.value?.commandsBefore ?? []).untilWait, runtime.stageBeforePage)
        const type = dependencies.textSpeed() === 0 ? showWholePage : typeNextCharacter

        if (delayMilliseconds > 0) {
            typing = scheduler.start(() => playHeldBackThen(type), delayMilliseconds)
        } else {
            playHeldBackThen(type)
        }
        dependencies.onStarted()
    }

    /** Plays the tags a `[wait]` held back before the text, each wait in turn, then goes on. */
    function playHeldBackThen(next: () => void) {
        if (!runtime.hasCommandsWaiting(0)) {
            next()
            return
        }
        let reachedCommands: StageCommand[] = []
        const stageBefore = runtime.snapshot.stage

        act(() => {
            reachedCommands = runtime.reachOffset(0, true)
        })
        typing = scheduler.start(() => playHeldBackThen(next), totalWaitOf(reachedCommands, stageBefore))
    }

    /**
     * Shows one more character, after the inline commands written at this point. `[wait]` and waited
     * animations pause the typing.
     */
    function typeNextCharacter() {
        const text = page.value?.text

        if (text === undefined) {
            return
        }
        let reachedCommands: StageCommand[] = []
        const stageBefore = runtime.snapshot.stage

        act(() => {
            reachedCommands = runtime.reachOffset(visibleLength.value, true)
        })

        // A video reached in the text holds it back until it ends.
        if (visibleLength.value >= text.length || dependencies.isVideoPlaying()) {
            return
        }
        const waitMilliseconds = totalWaitOf(reachedCommands, stageBefore)

        // Tags written after a `[wait]` at this point play once it is over, before the text goes on.
        if (runtime.hasCommandsWaiting(visibleLength.value)) {
            typing = scheduler.start(typeNextCharacter, waitMilliseconds)
            return
        }
        typing = scheduler.start(() => {
            visibleLength.value++
            typeNextCharacter()
        }, waitMilliseconds + 1000 / Math.max(1, dependencies.textSpeed()))
    }

    function showWholePage() {
        typing?.cancel()
        const currentPage = page.value

        if (currentPage !== null) {
            visibleLength.value = currentPage.text.length
            act(() => runtime.reachOffset(currentPage.text.length))
        }
    }

    function resumeTyping() {
        if (page.value !== null && !isTypingComplete.value) {
            if (visibleLength.value === 0) {
                startTyping()
            } else {
                typeNextCharacter()
            }
        }
    }

    onScopeDispose(() => typing?.cancel())
    return {
        visibleLength,
        isTypingComplete,
        startTyping,
        showWholePage,
        pauseTyping: () => typing?.cancel(),
        resumeTyping,
    }
}
