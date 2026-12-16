/**
 * The player's presenter: the game, its controls and its layout, composed for `PlayerView`, which
 * only draws what this gives and hands back what the player does.
 */

import { computed, onMounted, provide, watch } from 'vue'
import { useMediaQueries } from '../app/mediaQuery'
import { useObservedSize } from '../app/observedSize'
import { LESS_MOTION, useSystemLessMotion, wantsLessMotion } from '../settings/lessMotion'
import type { PlayerOptions } from './playerOptions'
import { useKeyName } from '../input/useKeyName'
import { usePictureSurroundings } from './pictureSurroundings'
import { usePlayerSurroundings } from './playerSurroundings'
import { useFullscreen, useStageScale } from './stageWindow'
import { usePlayerControls, type PlayerControls } from './usePlayerControls'
import { usePlayerGame, type PlayerGame } from './usePlayerGame'
import { usePlayerLayout } from './usePlayerLayout'
import { useShownParts } from './useShownParts'

/** Less motion, as the settings or the system ask for it, given to every picture below. */
function usePlayerLessMotion(settings: PlayerOptions['settings']) {
    const systemLessMotion = useSystemLessMotion(useMediaQueries())
    const lessMotion = computed(() => wantsLessMotion(settings.value.motion, systemLessMotion.value))

    provide(LESS_MOTION, lessMotion)
    return lessMotion
}

/**
 * Where the player's parts stand on the stage, from the settings, what shows and the measured sizes
 * of the text box and the menu, and how much the stage is scaled.
 */
function usePlayerFrame(options: PlayerOptions, game: PlayerGame, controls: PlayerControls) {
    const { settings, parts } = options
    const layout = usePlayerLayout({
        settings: () => settings.value,
        isChoiceBelow: () => game.playback.choice.value?.below === true,
        isMenuFolded: () => controls.menuFolding.isMenuFolded.value,
        hasGauges: () => game.gauges.value.length > 0,
        grid: () => game.grid.value?.grid ?? null,
    })
    const textBoxSize = useObservedSize(parts.textBox)
    const quickMenuSize = useObservedSize(parts.quickMenu)

    watch(textBoxSize, size => layout.measureTextBox(size?.height ?? null))
    watch(quickMenuSize, size => layout.measureQuickMenu(size?.height ?? null))
    return { layout, scale: useStageScale(parts.viewport) }
}

/** Which of the player's parts show over the stage, from the game, the panels and the layout. */
function usePlayerShownParts(game: PlayerGame, layout: ReturnType<typeof usePlayerLayout>) {
    const { playback, panels, screen } = game

    return useShownParts({
        snapshot: () => playback.snapshot.value,
        isHudShown: () => playback.isHudShown.value,
        openPanel: () => panels.openPanel.value,
        page: () => playback.page.value,
        visibleLength: () => playback.visibleLength.value,
        errorMessage: () => playback.errorMessage.value,
        fullScreenPages: () => screen.fullScreenPages.value,
        choice: () => playback.choice.value,
        grid: () => game.grid.value,
        asked: () => game.asked.value,
        askedNumber: () => game.askedNumber.value,
        gauges: () => game.gauges.value,
        menuRight: () => layout.menuRight.value,
        quickMenuBottom: () => layout.quickMenuBottom.value,
    })
}

/** The player, which starts the game or resumes the save once its screen is drawn. */
export function usePlayer(options: PlayerOptions) {
    const { props } = options
    const surroundings = usePlayerSurroundings()
    const lessMotion = usePlayerLessMotion(options.settings)
    const game = usePlayerGame(options, surroundings, usePictureSurroundings(), () => controls.input, () => lessMotion.value)
    const fullscreen = useFullscreen(() => game.showNotice(game.text.value.fullscreenUnavailable))
    const controls = usePlayerControls(options, surroundings, game, fullscreen)
    const { layout, scale } = usePlayerFrame(options, game, controls)
    const shown = usePlayerShownParts(game, layout)
    const { session, panels, playback, cues, screen, saves } = game
    const { newGameQuestion, menuFolding, gestures } = controls

    onMounted(session.start)
    return {
        text: game.text, scheduler: surroundings.scheduler, catalog: session.catalog, remembered: session.remembered, changeHeld: session.changeHeld,
        panels, openPanel: panels.openPanel, isStateShown: panels.isStateShown,
        snapshot: playback.snapshot, drawnStage: playback.drawnStage, choose: playback.choose,
        visibleLength: playback.visibleLength, isTypingComplete: playback.isTypingComplete, isAuto: playback.isAuto, isSkipping: playback.isSkipping,
        titleCard: playback.titleCard, choiceTime: playback.choiceTime, errorMessage: playback.errorMessage, isGameLocked: playback.isGameLocked,
        canGoBackNow: playback.canGoBackNow, isHudShown: playback.isHudShown, goBack: playback.goBack, toggleSkipping: playback.toggleSkipping,
        playingVideo: cues.playingVideo, endVideo: cues.endVideo, musicVolume: cues.musicVolume,
        lockedNote: screen.lockedNote, announcement: screen.announcement, endingName: screen.endingName, endWords: screen.endWords,
        speakerName: screen.speakerName, speakerX: screen.speakerX, pageStyles: screen.pageStyles,
        boxClasses: screen.boxClasses, boxFrame: screen.boxFrame, plateFrame: screen.plateFrame, pagePlate: screen.pagePlate,
        chapterTitleClasses: screen.chapterTitleClasses, endingClasses: screen.endingClasses,
        notice: game.notice, endingsLine: game.endingsLine,
        slotSummaries: saves.slotSummaries, saveFile: saves.saveFile, openSlots: saves.openSlots, pickSlot: saves.pickSlot,
        typedName: game.typedName, answer: game.answer, typedNumber: game.typedNumber, boundsNote: game.boundsNote, typedNumberNote: game.typedNumberNote,
        isTypedNumberTaken: game.isTypedNumberTaken, answerNumber: game.answerNumber,
        isConfirmingNewGame: newGameQuestion.isConfirmingNewGame, isToBeContinued: newGameQuestion.isToBeContinued,
        startNewGame: newGameQuestion.startNewGame, cancelNewGame: newGameQuestion.cancelNewGame,
        isMenuFolded: menuFolding.isMenuFolded, running: menuFolding.running, fromMenu: menuFolding.fromMenu,
        autoFromMenu: menuFolding.autoFromMenu, toggleMenu: menuFolding.toggleMenu,
        escapeKey: useKeyName('Escape'), bindings: controls.bindings, isMapOffered: controls.isMapOffered, isJournalOffered: controls.isJournalOffered,
        isFullscreen: fullscreen.isFullscreen, toggleFullscreen: fullscreen.toggleFullscreen, backlogLines: controls.backlogLines,
        openMap: controls.openMap, leave: controls.leave, openLog: controls.openLog, goBackTo: controls.goBackTo,
        pickCell: controls.pickCell, markCell: controls.markCell, gestures, touchSurroundings: gestures.touchSurroundings,
        /** The Settings panel offers to keep the settings for this game alone, when the application says whether they are. */
        settingsScope: computed(() => props.settingsOf === undefined ? null : { gameName: props.story.project.name, isOwn: props.settingsOf === 'game' }),
        lessMotion, scale, ...layout, ...shown,
    }
}
