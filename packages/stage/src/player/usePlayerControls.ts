import { computed, ref } from 'vue'
import { hasJournal } from '@cyberdeck/core'
import type { BacklogLine } from '../components/BacklogPanel.vue'
import { useKeyName } from '../input/useKeyName'
import { usePlayerInput } from '../input/usePlayerInput'
import { useStageGestures } from '../input/useStageGestures'
import type { PlayerOptions } from './playerOptions'
import type { PlayerSurroundings } from './playerSurroundings'
import { useFullscreen } from './stageWindow'
import { useMenuFolding } from './useMenuFolding'
import { useNewGameQuestion } from './useNewGameQuestion'
import type { PlayerGame } from './usePlayerGame'

/**
 * What the player does to the game: the end screen's new game, the menu and what it opens, the log
 * and the grid's tiles, the keys, buttons, wheel and fingers, and the full screen.
 */
export function usePlayerControls(options: PlayerOptions, surroundings: PlayerSurroundings, game: PlayerGame) {
    const { props, settings, outputs, parts } = options
    const { session, panels, playerProgress, playback, cues, saves, screen, text } = game
    const { runtime } = session
    const { snapshot, decide, isAuto, isSkipping, toggleAuto, takeOverFromAuto } = playback
    const escapeKey = useKeyName('Escape')
    const bindings = computed(() => settings.value.bindings)
    const newGameQuestion = useNewGameQuestion({
        step: () => snapshot.value.step,
        isMissingChapters: () => game.missingChapters.value,
        pendingWrites: () => Promise.all([playerProgress.writing(), saves.writing()]),
        isLeaving: session.isLeaving,
        startNewGame: outputs.newGame,
        focusQuestion: () => parts.endScreen()?.focusQuestion(),
        focusAsker: () => parts.endScreen()?.focusAsker(),
    })
    /**
     * The map, once a choice was reached. For an author testing the story, the map is there from the
     * start, with every path shown.
     */
    const isMapOffered = computed(() => props.canOpenMap && (playerProgress.progress.value.points.length > 0 || props.canInspect))
    /** The journal is offered once the story shows the player anything. */
    const isJournalOffered = computed(() => hasJournal(props.story.project, session.remembered.value.endingIds))
    const menuFolding = useMenuFolding({
        settings,
        step: () => snapshot.value.step,
        isReachedByItself: playback.isReachedByItself,
        isAuto: () => isAuto.value,
        isSkipping: () => isSkipping.value,
        toggleAuto,
        takeOverFromAuto,
    })
    const { isFullscreen, toggleFullscreen } = useFullscreen(() => game.showNotice(text.value.fullscreenUnavailable))
    const backlogLines = ref<BacklogLine[]>([])

    /**
     * `time away` counts from when the player last decided something or left the game, even after a long
     * while on its end screen. Opening the map notes the time. So does hiding or closing the window, as
     * far as the browser lets the write finish: phones often close an app hidden in the background
     * without warning.
     */
    function openMap() {
        playerProgress.notePlayedNow()
        outputs.map()
    }

    function leave() {
        playerProgress.notePlayedNow()
        outputs.leave()
    }

    function openLog() {
        backlogLines.value = screen.logLines()
        panels.open('log')
    }

    /** A stop of the log picked: the story goes back there, and the log closes, unless a lock holds it. */
    function goBackTo(stopIndex: number) {
        if (playback.goBackTo(stopIndex)) {
            panels.close()
        }
    }

    const input = usePlayerInput({
        clock: surroundings.clock,
        bindings: () => bindings.value,
        panels,
        isTextHidden: game.isTextHidden,
        state: {
            isConfirmingNewGame: () => newGameQuestion.isConfirmingNewGame.value,
            isHudShown: () => playback.isHudShown.value,
            isVideoPlaying: () => cues.playingVideo.value !== null,
            isTitleCardShown: () => playback.titleCard.value !== null,
            isSkipping: () => isSkipping.value,
            isJournalOffered: () => isJournalOffered.value,
            isMapOffered: () => isMapOffered.value,
            isAtEnd: () => snapshot.value.step.type === 'end',
        },
        commands: {
            advance: playback.advance,
            goBack: playback.goBack,
            toggleAuto,
            takeOverFromAuto,
            toggleSkipping: playback.toggleSkipping,
            stopSkipping: playback.stopSkipping,
            dismissTitleCard: playback.dismissTitleCard,
            endVideo: cues.endVideo,
            toggleMenu: menuFolding.toggleMenu,
            openLog,
            openSlots: mode => void saves.openSlots(mode),
            openMap,
            toggleFullscreen,
            leave,
            cancelNewGame: () => void newGameQuestion.cancelNewGame(),
        },
    })
    const gestures = useStageGestures({
        scheduler: surroundings.scheduler,
        clock: surroundings.clock,
        page: surroundings.page,
        isPanelOpen: () => panels.openPanel.value !== 'none',
        input,
    })

    return {
        escapeKey, bindings, newGameQuestion, isMapOffered, isJournalOffered, menuFolding, isFullscreen, toggleFullscreen, backlogLines,
        openMap, leave, openLog, goBackTo, input, gestures,
        /** A tile of the grid picked: its counter takes its number. */
        pickCell: (number: number) => decide(() => runtime.pickCell(number)),
        /** A tile of a grid that marks, right-clicked or F: its marking counter takes its number. */
        markCell: (number: number) => decide(() => runtime.pickCell(number, true)),
    }
}

export type PlayerControls = ReturnType<typeof usePlayerControls>
