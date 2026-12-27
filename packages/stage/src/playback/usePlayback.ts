/**
 * Playback, apart from the player's template: the story's state as shown, the text typed letter by
 * letter with the waits written in it, auto mode, skipping, chapter title cards, timed choices, and
 * the locks on going back. Sounds, voices, videos, saves and progress stay with the player, which
 * hears of each move through the hooks and tells this presenter what it holds through the getters.
 */

import { computed, onScopeDispose, ref, shallowRef, type ComputedRef, type Ref } from 'vue'
import {
    RuntimeError,
    stageLockOf,
    type HeldChange,
    type PlayerSnapshot,
    type PlayerStep,
    type StageState,
    type StoredPage,
    type StoryRuntime,
    type WalkCommand,
    type WalkOutcome,
} from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { PlayerSettings } from '../settings/playerSettings'
import type { Clock, ScheduledTask, Scheduler } from '../ports/timers'
import { useAutoMode } from './useAutoMode'
import { useChoiceTimer, type ChoiceTime } from './useChoiceTimer'
import { useCoveredStage } from './useCoveredStage'
import { useHeldStaging } from './useHeldStaging'
import { useTyping, type Typing } from './useTyping'

/** While skipping, each page already read stays this long. */
export const SKIP_INTERVAL_MILLISECONDS = 70
/** How long a chapter's title stays over the stage before its text starts. */
export const TITLE_CARD_MILLISECONDS = 2800

/** Why a command did nothing, for the player to word: a lock, or skipping asked on text never read. */
export type PlaybackRefusal = 'locked' | 'readTextOnly'

/** What stopped the story: a loop showing nothing, or any other error thrown while it played. */
export type StoryStop = keyof Messages['player']['stopped']

/** The title of a chapter just started, shown over the stage before its text. */
export interface TitleCard {
    chapterId: string
    title: string
}

/** What playback tells the rest of the player as the story moves. */
export interface PlaybackHooks {
    /**
     * After every runtime action, the new state shown. `isNewStep` is true when the action reached
     * another page, choice or end.
     */
    onActed: (isNewStep: boolean) => void
    /** Before a decision of the player's plays forward: an answer, a tile, the start. */
    onDecision: () => void
    /** Before an option plays forward, picked by the player or by the time running out. */
    onChoosing: (optionId: string, isPlayersPick: boolean) => void
    /** Inside the action going back, the story already back where it goes. */
    onWentBack: () => void
    /** Once going back has shown the page again, whole. */
    onReturnedToPage: () => void
    onRefused: (refusal: PlaybackRefusal) => void
}

export interface PlaybackDependencies {
    runtime: StoryRuntime
    scheduler: Scheduler
    clock: Clock
    settings: () => Pick<PlayerSettings, 'textSpeed' | 'autoSpeed' | 'untimedChoices'>
    /** Whether the game shows each chapter's title as it starts. */
    showsTitleCards: () => boolean
    /** An author testing the story goes back where the story forbids it. */
    ignoresLocks: () => boolean
    /** An author testing the story skips text never read. */
    skipsUnread: () => boolean
    /** Whether the profile reached an ending, which lifts a lock `until an ending`. */
    hasReachedEnding: () => boolean
    /** Whether the page shown had been read before: skipping passes only those. */
    wasPageRead: () => boolean
    isVideoPlaying: () => boolean
    /** A voice or the page read aloud: auto mode waits for its end. */
    isVoicePlaying: () => boolean
    wasVoiceHeard: () => boolean
    isPanelOpen: () => boolean
    isTextHidden: () => boolean
    /** The words of what stopped the story, in the player's language. */
    stopMessages: () => Messages['player']['stopped']
    hooks: PlaybackHooks
}

export interface Playback extends Typing {
    readonly snapshot: Readonly<Ref<PlayerSnapshot>>
    /** In full-screen text, the pages of the screen up to the one shown. */
    readonly screenful: Readonly<Ref<StoredPage[]>>
    /** The stage as drawn, which keeps what a fade out covers until the screen is dark. */
    readonly drawnStage: ComputedRef<StageState>
    readonly page: ComputedRef<StoredPage | null>
    readonly choice: ComputedRef<Extract<PlayerStep, { type: 'choice' }>['choice'] | null>
    readonly isAuto: Readonly<Ref<boolean>>
    readonly isSkipping: Readonly<Ref<boolean>>
    readonly titleCard: Readonly<Ref<TitleCard | null>>
    readonly choiceTime: Readonly<Ref<ChoiceTime | null>>
    /** `, buttons stay`: the choice's buttons stay on screen but take no press while the staging after the pick plays. */
    readonly isChoiceHeld: ComputedRef<boolean>
    /** A story that loops, or any runtime error, worded in the player's language in place of a frozen page. */
    readonly errorMessage: Readonly<Ref<string | null>>
    /** The story is at its end, or an error stopped it: the end screen shows. */
    readonly isOver: ComputedRef<boolean>
    /** The lock holding at this point, `[game mode]` or `[no going back]`. Null while the player is free. */
    readonly lock: ComputedRef<'gameMode' | 'noGoingBack' | null>
    readonly isGameLocked: ComputedRef<boolean>
    readonly canGoBackNow: ComputedRef<boolean>
    /** The text, choices and menu: hidden by the player, and under a panel, a title card, a video or the end screen. */
    readonly isHudShown: ComputedRef<boolean>
    act: (action: () => void) => void
    decide: (action: () => void) => void
    choose: (optionId: string, isPlayersPick?: boolean) => void
    /** A move of the party during a walk, which plays on to what a mark it arrives on plays: what it did, null when no walk is shown. */
    walk: (command: WalkCommand) => WalkOutcome | null
    /** Plays the menu scene of the walk shown, `[walk: …, menu Camp]`, which returns to the walk once over. */
    openWalkMenu: () => void
    advance: () => void
    goBack: () => void
    /** Goes back to a stop of the log. False when a lock forbids it. */
    goBackTo: (stopIndex: number) => boolean
    applyChange: (change: HeldChange) => void
    dismissTitleCard: () => void
    forgetTitleCard: () => void
    toggleAuto: () => void
    stopAuto: () => void
    takeOverFromAuto: () => void
    toggleSkipping: () => void
    stopSkipping: () => void
    clearError: () => void
    /** Stops the story before it starts, the end screen saying why. */
    stopBy: (stop: StoryStop) => void
    /** Whether auto mode or skipping, not the player, moved the story to this step. */
    isReachedByItself: (step: PlayerStep) => boolean
}

export function usePlayback(dependencies: PlaybackDependencies): Playback {
    const { runtime, scheduler, settings, hooks } = dependencies
    const snapshot = shallowRef<PlayerSnapshot>(runtime.snapshot)
    const screenful = shallowRef<StoredPage[]>([])
    const canGoBack = ref(false)
    const stoppedBy = ref<StoryStop | null>(null)
    const errorMessage = computed(() => stoppedBy.value === null ? null : dependencies.stopMessages()[stoppedBy.value])
    const isSkipping = ref(false)
    const titleCard = ref<TitleCard | null>(null)
    let skipping: ScheduledTask | undefined
    let titleCardShowing: ScheduledTask | undefined
    /** The step auto mode or skipping last moved the story to by itself. */
    let stepReachedByItself: PlayerStep | null = null

    const page = computed(() => snapshot.value.step.type === 'page' ? snapshot.value.step.page : null)
    const choice = computed(() => snapshot.value.step.type === 'choice' ? snapshot.value.step.choice : null)
    const lock = computed(() =>
        dependencies.ignoresLocks() ? null : stageLockOf(snapshot.value.stage, dependencies.hasReachedEnding()))
    const isGameLocked = computed(() => lock.value !== null)
    const canGoBackNow = computed(() => canGoBack.value && !isGameLocked.value)
    const isHudShown = computed(() =>
        !dependencies.isTextHidden()
        && !dependencies.isPanelOpen()
        && snapshot.value.step.type !== 'end'
        && stoppedBy.value === null
        && titleCard.value === null
        && !dependencies.isVideoPlaying())
    const typing = useTyping({
        runtime,
        scheduler,
        act,
        page,
        textSpeed: () => settings().textSpeed,
        isVideoPlaying: dependencies.isVideoPlaying,
        onStarted: continueSkipping,
    })
    const { isTypingComplete, startTyping, showWholePage } = typing
    const isAuto = useAutoMode({
        scheduler,
        step: () => snapshot.value.step,
        isTypingComplete: () => isTypingComplete.value,
        isVideoPlaying: dependencies.isVideoPlaying,
        isTitleCardShown: () => titleCard.value !== null,
        isPanelOpen: dependencies.isPanelOpen,
        isTextHidden: dependencies.isTextHidden,
        isVoicePlaying: dependencies.isVoicePlaying,
        wasVoiceHeard: dependencies.wasVoiceHeard,
        autoSpeed: () => settings().autoSpeed,
        moveOn: moveOnByItself,
    })
    const heldStaging = useHeldStaging({ runtime, scheduler, act })
    const drawnStage = useCoveredStage(() => heldStaging.stage.value ?? snapshot.value.stage, scheduler)
    const choiceTime = useChoiceTimer({
        scheduler,
        clock: dependencies.clock,
        step: () => snapshot.value.step,
        // A choice whose buttons stay, held while the staging after a pick plays, waits for it before its time runs again.
        isShown: () => isHudShown.value && !heldStaging.isPlaying.value,
        isUntimed: () => settings().untimedChoices,
        onTimeRunsOut: optionId => choose(optionId, false),
    })

    /**
     * Runs a runtime action and shows its new state. A story that loops, or any other error, becomes a
     * message in the player's language, not a frozen page.
     */
    function act(action: () => void) {
        const stepBefore = runtime.snapshot.step

        try {
            action()
        } catch (error) {
            stoppedBy.value = error instanceof RuntimeError ? error.code : 'storyStopped'
        }
        snapshot.value = runtime.snapshot
        screenful.value = runtime.screenfulPages()
        canGoBack.value = runtime.canGoBack

        if (runtime.snapshot.step !== stepBefore) {
            heldStaging.stop()
        }
        hooks.onActed(runtime.snapshot.step !== stepBefore)
    }

    /**
     * Plays forward, then shows the title of a chapter just started. The chapter's text starts typing
     * once the title is gone.
     */
    function playForward(action: () => void) {
        const chapterBefore = runtime.currentChapter

        act(action)
        const chapter = runtime.currentChapter

        if (
            dependencies.showsTitleCards()
            && chapter !== null
            && chapter !== chapterBefore
            && chapter.title !== null
            && !isSkipping.value
        ) {
            titleCard.value = { chapterId: chapter.id, title: chapter.title }
            titleCardShowing?.cancel()
            titleCardShowing = scheduler.start(dismissTitleCard, TITLE_CARD_MILLISECONDS)
            return
        }
        startTyping()
    }

    /** Going back or loading leaves the chapter's start behind: its title goes, and nothing waits for it. */
    function forgetTitleCard() {
        titleCardShowing?.cancel()
        titleCard.value = null
    }

    function dismissTitleCard() {
        titleCardShowing?.cancel()

        if (titleCard.value !== null) {
            titleCard.value = null
            startTyping()
        }
    }

    /** Auto mode and skipping move the story on by themselves: the menu stays as the player left it. */
    function moveOnByItself() {
        const stepBefore = snapshot.value.step

        playForward(() => runtime.next())
        stepReachedByItself = snapshot.value.step === stepBefore ? stepReachedByItself : snapshot.value.step
    }

    function toggleAuto() {
        isAuto.value = !isAuto.value

        if (isAuto.value) {
            stopSkipping()
        }
    }

    /**
     * On a page, any input of the player's other than Auto takes over from auto mode. Answering a
     * question keeps auto mode.
     */
    function takeOverFromAuto() {
        if (snapshot.value.step.type === 'page') {
            isAuto.value = false
        }
    }

    /** Passes the page if it was read before. New text, a choice or the end stops skipping. */
    function continueSkipping() {
        skipping?.cancel()

        if (!isSkipping.value) {
            return
        }
        const shownPage = page.value

        if (shownPage === null || !(dependencies.wasPageRead() || dependencies.skipsUnread())) {
            isSkipping.value = false
            return
        }
        skipping = scheduler.start(() => {
            if (isSkipping.value && page.value === shownPage) {
                showWholePage()
                moveOnByItself()
            }
        }, SKIP_INTERVAL_MILLISECONDS)
    }

    function stopSkipping() {
        isSkipping.value = false
        skipping?.cancel()
    }

    function toggleSkipping() {
        if (isSkipping.value) {
            stopSkipping()
        } else if (page.value !== null && (dependencies.wasPageRead() || dependencies.skipsUnread())) {
            isSkipping.value = true
            continueSkipping()
        } else {
            hooks.onRefused('readTextOnly')
        }
    }

    /** The first press shows the whole page at once. The next one moves on. */
    function advance() {
        if (page.value === null) {
            return
        }

        if (!isTypingComplete.value) {
            showWholePage()
            return
        }
        playForward(() => runtime.next())
    }

    /** Steps back through the runtime: the page comes back complete, as it was already read, and its voice is heard again. */
    function returnBy(stepBack: () => void) {
        isAuto.value = false
        stoppedBy.value = null
        forgetTitleCard()
        act(() => {
            stepBack()
            hooks.onWentBack()
        })
        showWholePage()
        hooks.onReturnedToPage()
    }

    /** The previous page comes back complete: it was already read. */
    function goBack() {
        if (isGameLocked.value) {
            hooks.onRefused('locked')
            return
        }

        if (!runtime.canGoBack) {
            return
        }
        returnBy(() => runtime.back())
    }

    function goBackTo(stopIndex: number): boolean {
        if (isGameLocked.value) {
            return false
        }
        returnBy(() => runtime.backTo(stopIndex))
        return true
    }

    /** A decision of the player's, which plays forward from it. */
    function decide(action: () => void) {
        hooks.onDecision()
        playForward(action)
    }

    /**
     * An option picked, either by the player, which is a decision of theirs, or by the time running out,
     * which is not.
     */
    function choose(optionId: string, isPlayersPick = true) {
        hooks.onChoosing(optionId, isPlayersPick)
        playForward(() => runtime.choose(optionId))
        heldStaging.play()
    }

    function walk(command: WalkCommand): WalkOutcome | null {
        // Typed wide, as TypeScript does not see the action below assign it.
        let outcome = null as WalkOutcome | null

        playForward(() => {
            outcome = runtime.walk(command)
        })
        return outcome
    }

    /** A value an author changed by hand in the State panel, or the party's order the player set, which the story reads from now on. */
    function applyChange(change: HeldChange) {
        runtime.change(change)
        snapshot.value = runtime.snapshot
    }

    onScopeDispose(() => {
        skipping?.cancel()
        titleCardShowing?.cancel()
    })

    return {
        ...typing,
        snapshot,
        screenful,
        drawnStage,
        page,
        choice,
        isAuto,
        isSkipping,
        titleCard,
        choiceTime,
        isChoiceHeld: heldStaging.isPlaying,
        errorMessage,
        isOver: computed(() => snapshot.value.step.type === 'end' || errorMessage.value !== null),
        lock,
        isGameLocked,
        canGoBackNow,
        isHudShown,
        act,
        decide,
        choose,
        walk,
        openWalkMenu: () => playForward(() => runtime.openWalkMenu()),
        advance,
        goBack,
        goBackTo,
        applyChange,
        dismissTitleCard,
        forgetTitleCard,
        toggleAuto,
        stopAuto: () => { isAuto.value = false },
        takeOverFromAuto,
        toggleSkipping,
        stopSkipping,
        clearError: () => { stoppedBy.value = null },
        stopBy: stop => { stoppedBy.value = stop },
        isReachedByItself: step => step === stepReachedByItself,
    }
}
