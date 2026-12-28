import { computed, ref, shallowRef, watch } from 'vue'
import { hasJournal, languagesOf } from '@cyberdeck/core'
import type { BacklogLine } from './useBacklogPanel'
import { usePlayerInput } from '../input/usePlayerInput'
import { useStageGestures } from '../input/useStageGestures'
import type { PlayerOptions } from './playerOptions'
import type { PlayerSurroundings } from './playerSurroundings'
import { useMenuFolding } from './useMenuFolding'
import { useNewGameQuestion } from './useNewGameQuestion'
import type { PlayerGame } from './usePlayerGame'
import { gameLanguageMenu, languageKept } from '../settings/gameLanguage'

/**
 * How a button of the menu that serves a walk shows: dimmed while a scene the walk plays goes on, so that the row keeps
 * its places, and hidden away from a walk.
 */
export type WalkButtonState = 'offered' | 'dimmed' | 'hidden'

/**
 * What the player does to the game: the end screen's new game, the menu and what it opens, the log
 * and the grid's tiles, the keys, buttons, wheel and fingers, and the full screen, toggled through
 * `fullscreen`.
 */
export function usePlayerControls(
    options: PlayerOptions,
    surroundings: PlayerSurroundings,
    game: PlayerGame,
    fullscreen: { toggleFullscreen: () => void },
) {
    const { props, settings, outputs, parts } = options
    const { session, panels, playerProgress, playback, cues, saves, screen } = game
    const { runtime } = session
    const { snapshot, decide, isAuto, isSkipping, toggleAuto, takeOverFromAuto } = playback
    const bindings = computed(() => settings.value.bindings)
    /** The language just picked, until it is kept. */
    const languagePicked = shallowRef<{ language: string } | null>(null)
    /**
     * The language the next new game plays in: the one the player picked, or the one the application gives such a game.
     * The one picked is among the game's own settings: a game following the profile's leaves it aside.
     */
    const chosenLanguage = computed(() => languageKept(
        languagesOf(props.story.project),
        languagePicked.value?.language ?? (props.settingsOf === 'profile' ? undefined : playerProgress.progress.value.language),
        props.defaultLanguage ?? props.story.project.locale,
    ))
    /** The language menu of the Settings panel, for a game of several languages, when the application lets the player choose. */
    const languageMenu = computed(() =>
        props.defaultLanguage === undefined ? null : gameLanguageMenu(languagesOf(props.story.project), chosenLanguage.value))

    /** A language picked for the game gives it settings of its own, once it is kept. The menu shows it at once. */
    async function pickLanguage(language: string) {
        const picked = { language }

        languagePicked.value = picked

        if (await playerProgress.recordLanguage(language)) {
            outputs.ownSettings(true)
        } else {
            game.showNotice(game.messages.value.player.languageNotKept)
        }

        if (languagePicked.value === picked) {
            languagePicked.value = null
        }
    }

    const newGameQuestion = useNewGameQuestion({
        step: () => snapshot.value.step,
        isMissingChapters: () => game.missingChapters.value,
        pendingWrites: () => Promise.all([playerProgress.writing(), saves.writing()]),
        isLeaving: session.isLeaving,
        startNewGame: () => outputs.newGame(chosenLanguage.value),
        focusQuestion: () => parts.endScreen()?.focusQuestion(),
        focusAsker: () => parts.endScreen()?.focusAsker(),
    })
    /**
     * The routes explored, once a choice was reached. For an author testing the story, they are there from the
     * start, with every path shown.
     */
    const isRoutesOffered = computed(() => props.canOpenMap && (playerProgress.progress.value.points.length > 0 || props.canInspect))
    const isWalking = computed(() => game.walk.walking.value !== null)
    /** A walk under way, at the walk itself or in a scene it plays: its buttons keep their places, those it alone offers dimmed. */
    const isWalkUnderWay = computed(() => game.walk.underWay.value !== null)
    /** A street of buildings shows, walked along with the movement keys and swipes. */
    const isOnStreet = () => game.street.building.value !== null
    /** The Routes button, which leaves its place to the Map button for a whole walk: the routes are then a tab of the dungeon map. */
    const isRoutesButtonShown = computed(() => isRoutesOffered.value && !isWalkUnderWay.value)
    /** The Map and Party buttons, and their keys: offered during a walk, Party for a walk with a party. */
    const walkButtons = computed((): Record<'map' | 'party', WalkButtonState> => {
        const awayFromWalk = isWalkUnderWay.value ? 'dimmed' : 'hidden'
        const state = isWalking.value ? 'offered' : awayFromWalk

        return { map: state, party: snapshot.value.stage.party.length > 0 ? state : 'hidden' }
    })

    // The dungeon map shows the walk: once the walk is gone, so is its map, giving the stage back its inputs.
    watch(isWalking, walking => {
        if (!walking && panels.openPanel.value === 'map') {
            panels.close()
        }
    })
    // The party's cards show the party: once it is gone, so are they.
    watch(() => snapshot.value.stage.party.length === 0, isGone => {
        if (isGone && panels.openPanel.value === 'party') {
            panels.close()
        }
    })
    // The story waits behind a panel: skipping stops, and a movement key still held moves the party no further. What a
    // mark reached meanwhile plays starts once the panel closes, or at the end of the step still under way.
    watch(panels.openPanel, panel => {
        if (panel !== 'none') {
            playback.stopSkipping()
            game.walk.stopMoving()
            game.street.stopMoving()
        } else if (!game.walk.isMoving.value) {
            playback.arrive()
        }
    }, { flush: 'sync' })
    /** The journal is offered once the story shows the player anything. */
    const isJournalOffered = computed(() => hasJournal(props.story.project, session.remembered.value.endingIds))
    /** The Settings panel offers to keep the settings for this game alone, when the application says whether they are. */
    const settingsScope = computed(() => props.settingsOf === undefined ? null : { gameName: props.story.project.name, isOwn: props.settingsOf === 'game' })
    const menuFolding = useMenuFolding({
        settings,
        step: () => snapshot.value.step,
        isReachedByItself: playback.isReachedByItself,
        isAuto: () => isAuto.value,
        isSkipping: () => isSkipping.value,
        toggleAuto,
        takeOverFromAuto,
    })
    const { toggleFullscreen } = fullscreen
    const backlogLines = ref<BacklogLine[]>([])

    /**
     * `time away` counts from when the player last decided something or left the game, even after a long
     * while on its end screen. Opening the routes notes the time. So does hiding or closing the window, as
     * far as the browser lets the write finish: phones often close an app hidden in the background
     * without warning.
     */
    function openRoutes() {
        playerProgress.notePlayedNow()
        outputs.map()
    }

    /** The dungeon map, with the routes one tab away. */
    function openMap() {
        panels.open('map')
    }

    function leave() {
        playerProgress.notePlayedNow()
        outputs.leave()
    }

    /**
     * The key and the button that leave ask first, both easily pressed by accident. Nothing is asked once the game is
     * over, nor of an author testing the story, but in a walk, a street or a fight, where Escape is pressed to back out.
     */
    function askToLeave() {
        const isBackingOutPlace = isWalkUnderWay.value || isOnStreet() || snapshot.value.stage.foes.length > 0

        if (playback.isOver.value || (props.canInspect && !isBackingOutPlace)) {
            leave()
        } else {
            takeOverFromAuto()
            panels.open('leave')
        }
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
            isViewUnderWay: game.isViewUnderWay,
            isVideoPlaying: () => cues.playingVideo.value !== null,
            isTitleCardShown: () => playback.titleCard.value !== null,
            isSkipping: () => isSkipping.value,
            isJournalOffered: () => isJournalOffered.value,
            isRoutesOffered: () => isRoutesOffered.value,
            isMapOffered: () => walkButtons.value.map === 'offered',
            isPartyOffered: () => walkButtons.value.party === 'offered',
            isAtEnd: () => snapshot.value.step.type === 'end',
            canCancel: () => playback.choice.value?.options.some(option => option.cancel === true) === true,
            isChoiceShown: () => (playback.choice.value !== null && !isOnStreet()) || game.grid.value !== null,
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
            openRoutes,
            openMap,
            checkParty: () => panels.open('party'),
            toggleFullscreen,
            leave: askToLeave,
            cancelNewGame: () => void newGameQuestion.cancelNewGame(),
            cancelChoice: game.cancelChoice,
        },
        // The movement keys and swipes walk a dungeon, or along a street of buildings.
        walk: {
            isWalking: () => game.walk.walking.value !== null || isOnStreet(),
            hold: command => (isOnStreet() ? game.street : game.walk).hold(command),
            release: command => {
                game.walk.release(command)
                game.street.release(command)
            },
            press: command => (isOnStreet() ? game.street : game.walk).press(command),
            hasMenu: () => game.walk.hasMenu.value,
            openMenu: game.walk.openMenu,
            isOnStreet,
            goIn: game.street.goIn,
        },
        targets: {
            isShown: () => game.cardTargets.targets.value.length > 0,
            move: game.cardTargets.move,
            pick: game.cardTargets.pick,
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
        bindings, newGameQuestion, isRoutesOffered, isRoutesButtonShown, walkButtons, isJournalOffered, settingsScope, menuFolding,
        languageMenu, pickLanguage, backlogLines,
        openRoutes, openMap, leave, askToLeave, openLog, goBackTo, input, gestures, chooseOption: game.chooseOption,
        /** The place of the option selected as the choice shown appears, where the player asked for it. */
        selectedOptionIndex: computed(() => {
            const shownChoice = playback.choice.value

            return shownChoice === null ? null : game.rememberedOption.selectedIndexOf(shownChoice)
        }),
        /** A tile of the grid picked: its counter takes its number. */
        pickCell: (number: number) => decide(() => runtime.pickCell(number)),
        /** A tile of a grid that marks, right-clicked or F: its marking counter takes its number. */
        markCell: (number: number) => decide(() => runtime.pickCell(number, true)),
    }
}

export type PlayerControls = ReturnType<typeof usePlayerControls>
