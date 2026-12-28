<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { PlayerSettings } from '../settings/playerSettings'
import type { PlayableStory, SaveData } from '@cyberdeck/core'
import type { SaveStore } from '../shared/saveStore'
import { outputsTelling, type SettingsOwner } from '../player/playerOptions'
import { usePlayer } from '../player/usePlayer'
import BacklogPanel from './BacklogPanel.vue'
import JournalPanel from './JournalPanel.vue'
import ChoiceMenu from './ChoiceMenu.vue'
import CloseUpPanel from './CloseUpPanel.vue'
import GridMenu from './GridMenu.vue'
import SaveLoadPanel from './SaveLoadPanel.vue'
import SettingsPanel from './SettingsPanel.vue'
import StatePanel from './StatePanel.vue'
import PlayerTextBox from './PlayerTextBox.vue'
import FullScreenText from './FullScreenText.vue'
import GaugePanel from './GaugePanel.vue'
import QuickMenu from './QuickMenu.vue'
import AskForm from './AskForm.vue'
import StreetView from './StreetView.vue'
import CardRows from './CardRows.vue'
import WalkView from './WalkView.vue'
import DungeonMapPanel from './DungeonMapPanel.vue'
import EndScreen from './EndScreen.vue'
import VideoScreen from './VideoScreen.vue'
import TitleCard from './TitleCard.vue'
import StageLayers from './StageLayers.vue'
import StageNotice from './StageNotice.vue'
import PartyPanel from './PartyPanel.vue'
import LeaveButton from './LeaveButton.vue'
import LeaveQuestion from './LeaveQuestion.vue'
import { framedStyle } from '../player/framedLayout'

const props = defineProps<{
    story: PlayableStory
    saveStore: SaveStore
    /** Resumes this save instead of starting the story. */
    resumeFrom: SaveData | null
    /** `resumeFrom` is a point of the map: the lasting values stay as the profile keeps them. */
    resumesFromMap?: boolean
    /** Where leaving the game goes: `Library`, `Text`. */
    leaveLabel: string
    /** Offers the map of the routes explored, which the application shows when asked. */
    canOpenMap?: boolean
    /** Offers the state of the story beside the stage: for an author testing it, never for players. */
    canInspect?: boolean
    /** Lets an author testing the story go back, save and load where `[game mode]` or `[no going back]` forbids it. */
    ignoresLocks?: boolean
    /** Lets an author testing the story skip any text, not only what was read before. */
    skipsUnread?: boolean
    /**
     * Whose settings the game follows: its own or the profile's. When left out, the choice is not
     * offered. Not a boolean, which Vue would read as false when left out.
     */
    settingsOf?: SettingsOwner
    /**
     * The language a new game plays in while the player picked none for this game. When left out, its settings do not
     * offer to pick one.
     */
    defaultLanguage?: string
}>()
/** `newGame`: the end screen asks for the game again from its start, in `language`, as the library's *New game* starts it. */
const emit = defineEmits<{ leave: []; map: []; newGame: [language: string]; ownSettings: [isOwn: boolean] }>()
/** The player's choices: text speed, volumes, inputs. The application keeps them. */
const settings = defineModel<PlayerSettings>('settings', { required: true })

const stageLayers = useTemplateRef<InstanceType<typeof StageLayers>>('stageLayers')
const cardRows = useTemplateRef<InstanceType<typeof CardRows>>('cardRows')
const stageChoiceMenu = useTemplateRef<InstanceType<typeof ChoiceMenu>>('stageChoiceMenu')
const cardsChoiceMenu = useTemplateRef<InstanceType<typeof ChoiceMenu>>('cardsChoiceMenu')
const endScreen = useTemplateRef<InstanceType<typeof EndScreen>>('endScreen')
const textBox = useTemplateRef<{ $el: HTMLElement }>('textBox')
const quickMenu = useTemplateRef<{ $el: HTMLElement }>('quickMenu')
const leaveButton = useTemplateRef<{ $el: HTMLElement }>('leaveButton')
const { game, controls, layout, shown, closeUp, framing, fullscreen, lessMotion, scale, orderParty, dungeonViews, scheduler, escapeKey } = usePlayer({
    props,
    settings,
    outputs: outputsTelling(emit),
    parts: {
        viewport: useTemplateRef<HTMLElement>('viewport'),
        textBox: () => textBox.value?.$el,
        quickMenu: () => quickMenu.value?.$el,
        choiceMenu: () => (cardsChoiceMenu.value ?? stageChoiceMenu.value)?.element() ?? undefined,
        leaveButton: () => leaveButton.value?.$el,
        stageLayers: () => stageLayers.value,
        partyRow: () => cardRows.value?.party() ?? null,
        partyColumns: () => cardRows.value?.partyColumns() ?? [],
        foesRow: () => cardRows.value?.foes() ?? null,
        endScreen: () => endScreen.value,
        choiceBackOut: () => cardsChoiceMenu.value?.cancelButton() ?? null,
    },
})
// A template unwraps refs only at the top level: each group's refs are taken out of it, and its commands are called through it.
const { messages, panels, notice, endingsLine } = game
const { shownScenes: walkScenes, motion: walkMotion, isMoving: isWalkMoving, caption: walkCaption, hasMenu: hasWalkMenu, walking } = game.walk
const { rowTargets, pictureTargets } = game.cardTargets
const { shownScenes: streetScenes, motion: streetMotion, isMoving: isStreetMoving, caption: streetCaption } = game.street
const { full: dungeonMap, corner: cornerMap, summary: dungeonMapSummary, placeName: dungeonMapPlace } = game.dungeonMap
const { shown: walkPlace } = game.walkPlace
const { heading: placeHeading } = game.placeHeading
const { catalog, remembered } = game.session
const { openPanel, isStateShown } = panels
const { viewWindow, drawnStage } = framing
const {
    snapshot, visibleLength, isTypingComplete, isAuto, isSkipping, titleCard, choiceTime, isChoiceHeld, errorMessage, isGameLocked, canGoBackNow,
    isHudShown,
} = game.playback
const { playingVideo, musicVolume } = game.cues
const {
    lockedNote, announcement, endingName, endWords, speakerName, speakerX, pageStyles, boxClasses, boxFrame, plateFrame, pagePlate,
    chapterTitleClasses, endingClasses,
} = game.screen
const { slotSummaries, saveFile } = game.saves
const { isConfirmingNewGame, isToBeContinued } = controls.newGameQuestion
const {
    bindings, isRoutesOffered, isRoutesButtonShown, walkButtons, isJournalOffered, backlogLines, gestures, settingsScope, selectedOptionIndex,
    languageMenu, menuFolding,
} = controls
const { isMenuFolded, running } = menuFolding
const { isFullscreen } = fullscreen
const {
    interfaceScale, interfaceStage, boxWidth, textScale, quickMenuBottom, quickMenuTop, quickMenuTopLeft, gridArea, partyRoom, leaveButtonClearance, framed,
} = layout
const {
    gauges, party, checkedParty, partyGauges, partyPlace, foes, foesPlace, foesAnnouncement, fullScreenText, page, keptPage, gridCaption, choice, isStreetShown,
    grid, askedField, cardMove, isHudMounted, isQuickMenuLow, quickMenuStyle, isEndShown,
} = shown
/** What the choice menu shows, in either of its two places: null when no choice is shown. */
const choiceMenu = computed(() => choice.value === null ? null : {
    choice: choice.value,
    time: choiceTime.value,
    scheduler,
    selectedIndex: selectedOptionIndex.value,
    isHeld: isChoiceHeld.value,
    bindings: bindings.value,
    showsKeys: settings.value.showKeys,
    words: messages.value.player,
    move: cardMove.value,
    takesKeys: openPanel.value === 'none',
})
</script>

<template>
    <div
        ref="viewport"
        class="viewport"
    >
        <div
            class="screen"
            :class="{ 'readable-font': settings.readableFont, 'strong-contrast': settings.strongContrast, 'less-motion': lessMotion }"
            :style="{
                width: `${interfaceStage.width}px`,
                height: `${interfaceStage.height}px`,
                transform: `translate(-50%, -50%) scale(${scale * interfaceScale})`,
                '--text-scale': textScale,
                '--quick-menu-bottom': `${quickMenuBottom}px`,
                '--quick-menu-top': `${quickMenuTop}px`,
                '--quick-menu-top-left': `${quickMenuTopLeft}px`,
                '--box-width': `${boxWidth}px`,
                '--party-above': `${partyRoom.above}px`,
                '--party-below': `${partyRoom.below}px`,
                '--leave-button-clearance': `${leaveButtonClearance}px`,
                ...framedStyle(framed, layout.columnTextScale.value),
            }"
            @click="gestures.onClick"
            @contextmenu="gestures.onContextMenu"
            @wheel.passive="gestures.onWheel"
            @pointerdown="gestures.onPointerDown"
            @pointermove="gestures.onPointerMove"
            @pointerup="gestures.onPointerUp"
            @pointercancel="gestures.onPointerCancel"
        >
            <p
                class="announcement"
                aria-live="polite"
                aria-atomic="true"
            >{{ announcement }}</p>
            <StageLayers
                ref="stageLayers"
                :drawn="drawnStage"
                :stage="snapshot.stage"
                :catalog="catalog"
                :scheduler="scheduler"
                :interface-scale="interfaceScale"
                :music-volume="musicVolume"
                :picture-targets="pictureTargets"
                :view-window="viewWindow"
                @pick="game.cardTargets.pickCard"
                @point="game.cardTargets.point"
            >
                <GaugePanel
                    v-if="gauges.length > 0"
                    :gauges="gauges"
                    :less-motion="lessMotion"
                    :is-beside-view="viewWindow !== null"
                    @sizes="layout.measureGauges"
                    @enlarge="(counterId, event) => gestures.onClickOver(event, () => closeUp.openGauge(counterId))"
                />
            </StageLayers>
            <VideoScreen
                v-if="playingVideo !== null"
                :video="playingVideo"
                :shows-captions="settings.captions"
                :language="story.project.locale"
                :volume="settings.musicVolume"
                @end="game.cues.endVideo"
            />
            <!-- Kept while hidden under a panel: shown again, it leaves the focus where closing the panel put it. -->
            <FullScreenText
                v-if="fullScreenText !== null"
                v-show="isHudShown"
                :pages="fullScreenText.pages"
                :visible-length="fullScreenText.visibleLength"
                :is-complete="isTypingComplete"
            />
            <!--
                The page read; the page before a code asked or a choice on cards, kept whole meanwhile; or a grid's
                caption, its values filled in, kept while the grid waits.
            -->
            <PlayerTextBox
                v-else-if="page !== null || keptPage !== null || gridCaption !== null"
                ref="textBox"
                :page="page"
                :kept-page="keptPage"
                :grid-caption="gridCaption"
                :speaker="speakerName"
                :visible-length="visibleLength"
                :is-complete="isTypingComplete"
                :styles="pageStyles"
                :speaker-x="speakerX"
                :stage-width="interfaceStage.width"
                :box-width="boxWidth"
                :settings="settings"
                :box-classes="boxClasses"
                :box-frame="boxFrame"
                :plate-classes="pagePlate.classes"
                :plate-frame="plateFrame"
                :plate-color="pagePlate.color"
                :heading="placeHeading"
            />
            <ChoiceMenu
                v-if="choiceMenu !== null && choiceMenu.choice.onCards === undefined"
                ref="stageChoiceMenu"
                :key="choiceMenu.choice.id"
                v-bind="choiceMenu"
                @choose="controls.chooseOption"
            />
            <GridMenu
                v-if="grid !== null"
                :key="grid.grid.id"
                :grid="grid.grid"
                :items="grid.items"
                :catalog="catalog"
                :start="grid.start"
                :bindings="bindings"
                :area="gridArea"
                :touch-surroundings="gestures.touchSurroundings"
                :takes-keys="openPanel === 'none'"
                @pick="controls.pickCell"
                @mark="controls.markCell"
            />
            <!-- Hidden while a panel is open, as the menu is, a move under way ending behind it. -->
            <WalkView
                v-if="walkScenes.length > 0 && isHudMounted"
                :style="{ visibility: isHudShown ? 'visible' : 'hidden' }"
                :scenes="walkScenes"
                :views="dungeonViews"
                :motion="walkMotion"
                :is-moving="isWalkMoving"
                :caption="walkCaption"
                :corner-map="cornerMap"
                :place="walkPlace"
                :has-menu="hasWalkMenu"
                :is-still="walking === null"
                :bindings="bindings"
                :shows-keys="settings.showKeys"
                :box-classes="boxClasses"
                :box-frame="boxFrame"
                @press="game.walk.press"
                @settled="game.walk.settle"
                @menu="game.walk.openMenu"
                @map="controls.openMap"
            />
            <CardRows
                ref="cardRows"
                :party="party"
                :party-place="partyPlace"
                :foes="foes"
                :foes-place="foesPlace"
                :party-above="partyRoom.partyAbove"
                :targets="rowTargets"
                :foes-announcement="foesAnnouncement"
                :targets-label="messages.player.targetCards"
                @pick="game.cardTargets.pickCard"
                @point="game.cardTargets.point"
                @focus="game.cardTargets.noteFocus"
                @blur="game.cardTargets.noteBlur"
                @enlarge="(key, event) => gestures.onClickOver(event, () => closeUp.openCard(key))"
            />
            <!-- A choice picked on cards comes after them, so that Tab goes from the cards to its button backing out, Shift+Tab back. -->
            <ChoiceMenu
                v-if="choiceMenu !== null && choiceMenu.choice.onCards !== undefined"
                ref="cardsChoiceMenu"
                :key="choiceMenu.choice.id"
                v-bind="choiceMenu"
                @choose="controls.chooseOption"
            />
            <StreetView
                v-if="isStreetShown"
                :scenes="streetScenes"
                :motion="streetMotion"
                :is-held="isStreetMoving || isChoiceHeld"
                :caption="streetCaption"
                :bindings="bindings"
                :shows-keys="settings.showKeys"
                :box-classes="boxClasses"
                :box-frame="boxFrame"
                @press="game.street.press"
                @settled="game.street.settle"
            />
            <AskForm
                v-if="askedField !== null"
                :key="askedField.fieldId"
                v-model="askedField.typed.value"
                :field-id="askedField.fieldId"
                :label="askedField.label"
                :placeholder="askedField.placeholder"
                :maxlength="askedField.maxlength"
                :inputmode="askedField.inputmode"
                :is-verbatim="askedField.isVerbatim"
                :bounds="askedField.bounds"
                :note="askedField.note"
                :is-taken="askedField.isTaken"
                :confirm-label="messages.player.confirmAnswer"
                :is-in-view="viewWindow !== null"
                @answer="askedField.answer"
            />
            <!-- Hidden but still measured while a panel is open: the walk's view keeps its size, and the focus goes back to the button that opened it. -->
            <QuickMenu
                v-if="isHudMounted"
                ref="quickMenu"
                :class="{ low: isQuickMenuLow }"
                :style="[quickMenuStyle, { visibility: isHudShown ? 'visible' : 'hidden' }]"
                :bindings="bindings"
                :shows-keys="settings.showKeys"
                :menu-buttons="settings.menuButtons"
                :is-folded="isMenuFolded"
                :is-narrow="game.isViewUnderWay() && interfaceScale > 1"
                :running="running"
                :can-go-back="canGoBackNow"
                :is-game-locked="isGameLocked"
                :is-journal-offered="isJournalOffered"
                :is-routes-shown="isRoutesButtonShown"
                :walk-buttons="walkButtons"
                :can-inspect="canInspect"
                :is-state-shown="isStateShown"
                :is-auto="isAuto"
                :is-skipping="isSkipping"
                @back="menuFolding.fromMenu(game.playback.goBack)"
                @log="menuFolding.fromMenu(controls.openLog)"
                @journal="menuFolding.fromMenu(() => panels.open('journal'))"
                @save="menuFolding.fromMenu(() => game.saves.openSlots('save'))"
                @load="menuFolding.fromMenu(() => game.saves.openSlots('load'))"
                @state="menuFolding.fromMenu(panels.toggleState)"
                @auto="menuFolding.autoFromMenu"
                @skip="menuFolding.fromMenu(game.playback.toggleSkipping)"
                @routes="menuFolding.fromMenu(controls.openRoutes)"
                @map="menuFolding.fromMenu(controls.openMap)"
                @party="menuFolding.fromMenu(() => panels.open('party'))"
                @settings="menuFolding.fromMenu(() => panels.open('settings'))"
                @fold="menuFolding.toggleMenu"
            />
            <!-- Kept under the other panels: it takes the focus when the State button opens it, never as one of them closes. -->
            <StatePanel
                v-if="canInspect && isStateShown"
                v-show="openPanel === 'none'"
                :story="story"
                :snapshot="snapshot"
                :memory-ids="remembered.memoryIds"
                :ending-ids="remembered.endingIds"
                editable
                @change="game.session.changeHeld"
                @close="panels.hideState"
            />
            <!-- Under the panels, which open over a title too. -->
            <TitleCard
                :card="titleCard"
                :title-classes="chapterTitleClasses"
            />
            <JournalPanel
                v-if="openPanel === 'journal'"
                :story="story"
                :snapshot="snapshot"
                :ending-ids="remembered.endingIds"
                :shows-keys="settings.showKeys"
                @close="panels.close"
            />
            <BacklogPanel
                v-if="openPanel === 'log'"
                :lines="backlogLines"
                :locked-note="lockedNote"
                :shows-keys="settings.showKeys"
                @close="panels.close"
                @go-back="controls.goBackTo"
            />
            <SettingsPanel
                v-if="openPanel === 'settings'"
                v-model="settings"
                :is-fullscreen="isFullscreen"
                :game-language="languageMenu"
                :scope="settingsScope"
                @scope="isOwn => emit('ownSettings', isOwn)"
                @game-language="controls.pickLanguage"
                @close="panels.close"
                @toggle-fullscreen="fullscreen.toggleFullscreen"
            />
            <DungeonMapPanel
                v-if="openPanel === 'map' && dungeonMap !== null"
                :drawing="dungeonMap"
                :place-name="dungeonMapPlace"
                :summary="dungeonMapSummary"
                :is-routes-offered="isRoutesOffered"
                :shows-keys="settings.showKeys"
                :press-key="game.dungeonMap.pressKey"
                @close="panels.close"
                @routes="controls.openRoutes"
            />
            <PartyPanel
                v-if="openPanel === 'party'"
                :cards="checkedParty"
                :gauges="partyGauges"
                :shows-keys="settings.showKeys"
                @close="panels.close"
                @reorder="orderParty"
            />
            <CloseUpPanel
                v-if="openPanel === 'closeUp' && closeUp.shown.value !== null"
                :close-up="closeUp.shown.value"
                :shows-keys="settings.showKeys"
                @close="gestures.onClickOver($event, panels.close)"
            />
            <SaveLoadPanel
                v-if="openPanel === 'save' || openPanel === 'load'"
                :mode="openPanel"
                :slots="slotSummaries"
                :file="saveFile"
                :shows-keys="settings.showKeys"
                @close="panels.close"
                @pick="game.saves.pickSlot"
            />
            <LeaveQuestion
                v-if="openPanel === 'leave'"
                :is-preview="canInspect"
                :shows-keys="settings.showKeys"
                @stay="panels.close"
                @leave="controls.leave"
            />
            <StageNotice
                :message="notice"
                :is-below-view="(walkScenes.length > 0 || streetScenes.length > 0) && isHudShown"
            />
            <EndScreen
                v-if="isEndShown"
                ref="endScreen"
                :error-message="errorMessage"
                :ending-name="endingName"
                :end-words="endWords"
                :ending-classes="endingClasses"
                :endings-line="endingsLine"
                :is-confirming-new-game="isConfirmingNewGame"
                :is-to-be-continued="isToBeContinued"
                :can-go-back="canGoBackNow"
                :is-routes-offered="isRoutesOffered"
                :leave-label="leaveLabel"
                @new-game="controls.newGameQuestion.startNewGame"
                @cancel-new-game="controls.newGameQuestion.cancelNewGame"
                @back="game.playback.goBack"
                @routes="controls.openRoutes"
                @leave="controls.leave"
            />
        </div>
        <LeaveButton
            ref="leaveButton"
            :label="leaveLabel"
            :key-name="settings.showKeys ? escapeKey : null"
            @leave="controls.askToLeave"
        />
    </div>
</template>

<style scoped>
.viewport {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #000;
  /* The game's own colours, whatever the look of the application around it: its controls stay dark. */
  color-scheme: dark;
  --scrollbar-thumb: rgb(var(--stage-cyan));
}

.screen {
  position: absolute;
  top: 50%;
  left: 50%;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  cursor: pointer;
  /* A finger's swipes and presses are the game's: no browser scrolling, zooming or menu over the stage. */
  touch-action: none;
  -webkit-touch-callout: none;
}

.announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>

<style scoped src="./playerAccessibility.css"></style>
