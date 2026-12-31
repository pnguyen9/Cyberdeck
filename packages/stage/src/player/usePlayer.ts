/**
 * The player's presenter: the game, its controls and its layout, composed for `PlayerView`, which
 * only draws what this gives and hands back what the player does.
 */

import { computed, onMounted, onScopeDispose, provide, watch } from 'vue'
import { dungeonsOf, type CardRow } from '@cyberdeck/core'
import { TOUCH_SCREEN_QUERY, useMediaQueries, useMediaQuery } from '../app/mediaQuery'
import { useObservedSize } from '../app/observedSize'
import { LESS_MOTION, useSystemLessMotion, wantsLessMotion } from '../settings/lessMotion'
import { createDungeonViews } from './dungeonViews'
import type { PlayerOptions } from './playerOptions'
import { useKeyName } from '../input/useKeyName'
import { usePictureSurroundings } from './pictureSurroundings'
import { usePlayerSurroundings } from './playerSurroundings'
import { useFilledStage, useFullscreen } from './stageWindow'
import { usePlayerControls, type PlayerControls } from './usePlayerControls'
import { usePlayerGame, type PlayerGame } from './usePlayerGame'
import { usePlayerLayout } from './usePlayerLayout'
import { useCloseUp } from './useCloseUp'
import { isDrawnBelow, useShownParts } from './useShownParts'
import { foesPlace, partyPlace, rowCards, type FoesPlace, type PartyPlace } from './partyCards'
import { listText } from '../i18n/listText'
import { gaugeRow } from './gaugeLayout'

/** Where the party's and the foes' rows stand, null for a row not shown, and whether a framed view shows. */
interface RowPlaces {
    party: () => PartyPlace | null
    foes: () => FoesPlace | null
    isViewFramed: () => boolean
}

/** Less motion, as the settings or the system ask for it, given to every picture below. */
function usePlayerLessMotion(settings: PlayerOptions['settings']) {
    const systemLessMotion = useSystemLessMotion(useMediaQueries())
    const lessMotion = computed(() => wantsLessMotion(settings.value.motion, systemLessMotion.value))

    provide(LESS_MOTION, lessMotion)
    return lessMotion
}

/**
 * Where the player's parts stand on the stage, from the settings, what shows and the measured sizes
 * of the text box (or a framed view's message box) and the menu, and how much the stage is scaled.
 */
function usePlayerFrame(options: PlayerOptions, game: PlayerGame, controls: PlayerControls, places: RowPlaces) {
    const { settings, parts } = options
    const stageFit = useFilledStage(parts.viewport)
    const leaveButtonSize = useObservedSize(parts.leaveButton)
    const isTouchScreen = useMediaQuery(useMediaQueries(), TOUCH_SCREEN_QUERY)
    const layout = usePlayerLayout({
        settings: () => settings.value,
        isChoiceBelow: () => isDrawnBelow(game.playback.choice.value, places.isViewFramed(), game.screen.keptPage.value),
        isViewUnderWay: game.isViewUnderWay,
        isMenuFolded: () => controls.menuFolding.isMenuFolded.value,
        hasGauges: () => game.gauges.value.some(gauge => !gauge.onParty),
        grid: () => game.grid.value?.grid ?? null,
        partyPlace: places.party,
        foesPlace: places.foes,
        isPartyBeside: () => partyPlace(game.playback.snapshot.value.stage, true) !== null,
        cornerMap: () => {
            const corner = game.dungeonMap.corner.value

            return corner === null ? null : { place: corner.place, columns: corner.drawing.columns, rows: corner.drawing.rows }
        },
        mapCorners: () => dungeonsOf(options.props.story.project).flatMap(dungeon => dungeon.mapCorner === undefined ? [] : [dungeon.mapCorner]),
        stageFit: () => stageFit.value,
        leaveButtonHeight: () => leaveButtonSize.value?.height ?? 0,
        isTouchScreen: () => isTouchScreen.value,
    })
    const textBoxSize = useObservedSize(() => parts.textBox() ?? parts.messageBox())
    const choiceSize = useObservedSize(parts.choiceMenu)
    const quickMenuSize = useObservedSize(parts.quickMenu)
    const partyRowSize = useObservedSize(() => parts.partyRow()?.element())
    const leftColumnSize = useObservedSize(() => parts.partyColumns()[0])
    const rightColumnSize = useObservedSize(() => parts.partyColumns()[1])
    const foesRowSize = useObservedSize(() => parts.foesRow()?.element())

    watch(textBoxSize, size => layout.measureTextBox(size?.height ?? null))
    watch(choiceSize, size => layout.measureChoice(size?.height ?? null))
    watch(quickMenuSize, size => layout.measureQuickMenu(size?.height ?? null))
    watch(partyRowSize, size => layout.measurePartyRow(size?.height ?? null))
    watch([leftColumnSize, rightColumnSize], ([left, right]) => {
        // Hidden under a panel, the columns keep their room: the view behind is not drawn anew.
        if (left !== null || right !== null || game.panels.openPanel.value === 'none') {
            layout.measurePartyColumns(Math.max(left?.height ?? 0, right?.height ?? 0))
        }
    })
    watch(foesRowSize, size => layout.measureFoesRow(size?.height ?? null))
    return { layout, scale: computed(() => stageFit.value.scale) }
}

/** Which of the player's parts show over the stage, from the game, the panels and the layout. */
function usePlayerShownParts(options: PlayerOptions, game: PlayerGame, layout: ReturnType<typeof usePlayerLayout>, places: RowPlaces) {
    /**
     * The menu's row leaves the movement buttons their room beside it: along a street, and during a walk, its moves and
     * the scenes it plays alike, so that the row keeps its place.
     */
    const keepsPadRoom = () => places.isViewFramed() && (game.walk.underWay.value !== null || game.street.building.value !== null)

    const { playback, panels, screen } = game
    const cardsOf = (row: CardRow) =>
        rowCards(row, playback.snapshot.value.stage, game.gauges.value, game.session.catalog, game.messages.value.player)

    const closeUp = useCloseUp({
        cards: () => [...cardsOf('party'), ...cardsOf('foes')],
        gauges: () => game.gauges.value,
        messages: () => game.messages.value.player,
        panels,
    })

    const shown = useShownParts({
        snapshot: () => playback.snapshot.value,
        counters: () => options.props.story.project.counters,
        isHudShown: () => playback.isHudShown.value,
        openPanel: () => panels.openPanel.value,
        page: () => playback.page.value,
        keptPage: () => screen.keptPage.value,
        cardMove: () => screen.cardMove.value,
        visibleLength: () => playback.visibleLength.value,
        isOver: () => playback.isOver.value,
        fullScreenPages: () => screen.fullScreenPages.value,
        choice: () => playback.choice.value,
        isStreet: () => game.street.building.value !== null,
        isViewFramed: places.isViewFramed,
        grid: () => game.grid.value,
        askedField: () => game.askedField.value,
        gauges: () => game.gauges.value,
        partyGauges: () => game.gauges.value.filter(gauge => gauge.onParty).map(gauge => gaugeRow(gauge, game.messages.value.player)),
        party: () => cardsOf('party'),
        partyPlace: places.party,
        foes: () => cardsOf('foes'),
        foesPlace: places.foes,
        foesPresent: names => game.messages.value.player.foesPresent({ foes: listText(names, game.locale.value) }),
        menuRight: () => keepsPadRoom() ? Math.max(layout.menuRight.value, layout.framed.value.padRoom) : layout.menuRight.value,
        quickMenuBottom: () => layout.quickMenuBottom.value,
    })

    return { shown, closeUp }
}

/**
 * The player, which starts the game or resumes the save once its screen is drawn, in groups: the
 * game and the controls over it, where the parts stand and which show, the full screen, less motion,
 * the stage's scale, the timers its pictures play on and the name of the key that leaves.
 */
export function usePlayer(options: PlayerOptions) {
    const surroundings = usePlayerSurroundings()
    const lessMotion = usePlayerLessMotion(options.settings)
    const pictureSurroundings = usePictureSurroundings()
    const dungeonViews = createDungeonViews({
        canvas: pictureSurroundings.viewCanvas,
        scheduler: surroundings.scheduler,
        // Read once a walk shows, the layout being built from the game.
        windowWidth: () => layout.framed.value.window.width * layout.interfaceScale.value * scale.value,
    })
    const game = usePlayerGame(options, surroundings, pictureSurroundings, () => controls.input, () => lessMotion.value, dungeonViews.readyViews)
    const fullscreen = useFullscreen(() => game.showNotice(game.messages.value.player.fullscreenUnavailable))
    const controls = usePlayerControls(options, surroundings, game, fullscreen)
    const isViewUnderWay = computed(game.isViewUnderWay)
    const { isViewFramed } = game
    const shownPartyPlace = computed(() => game.playback.isHudShown.value ? partyPlace(game.playback.snapshot.value.stage, isViewFramed.value) : null)
    const shownFoesPlace = computed(() => game.playback.isHudShown.value ? foesPlace(game.playback.snapshot.value.stage, isViewFramed.value) : null)
    const places: RowPlaces = { party: () => shownPartyPlace.value, foes: () => shownFoesPlace.value, isViewFramed: () => isViewFramed.value }
    const { layout, scale } = usePlayerFrame(options, game, controls, places)
    const { shown, closeUp } = usePlayerShownParts(options, game, layout, places)
    const framing = {
        /** The framed view's window, which the stage's scene is drawn in during a walk or a street; null for the whole stage. */
        viewWindow: computed(() => isViewFramed.value ? layout.framed.value.window : null),
        /**
         * The stage as drawn: during a walk or a street, without its background, the view standing in its place and a
         * plain surround around the frame, and nothing behind a panel hiding them; the background comes back once the
         * walk or the street ends.
         */
        drawnStage: computed(() => {
            const drawn = game.playback.drawnStage.value

            return isViewUnderWay.value && drawn.backgroundId !== null ? { ...drawn, backgroundId: null } : drawn
        }),
    }

    /** Sets the party in the order the player chose in the party check, by character: shown at once, and autosaved as a move is. */
    function orderParty(characterIds: readonly string[]) {
        game.playback.applyChange({ type: 'partyOrder', characterIds })
        game.saves.autosave()
    }

    onMounted(game.session.start)
    onScopeDispose(dungeonViews.end)
    return {
        game, controls, layout, shown, closeUp, framing, fullscreen, lessMotion, scale, orderParty, dungeonViews, scheduler: surroundings.scheduler,
        escapeKey: useKeyName('Escape'),
    }
}
