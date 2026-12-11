<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { LanguageChoice } from '../i18n/locale'
import type { PlayerSettings } from '../settings/playerSettings'
import { MAXIMUM_ASKED_NAME_LENGTH, type PlayableStory, type SaveData } from '@cyberdeck/core'
import type { SaveStore } from '../saveStore'
import type { SettingsOwner } from '../player/playerOptions'
import { usePlayer } from '../player/usePlayer'
import BacklogPanel from './BacklogPanel.vue'
import JournalPanel from './JournalPanel.vue'
import ChoiceMenu from './ChoiceMenu.vue'
import GridMenu from './GridMenu.vue'
import SaveLoadPanel from './SaveLoadPanel.vue'
import SettingsPanel from './SettingsPanel.vue'
import StatePanel from './StatePanel.vue'
import TextBox from './TextBox.vue'
import FullScreenText from './FullScreenText.vue'
import GaugePanel from './GaugePanel.vue'
import QuickMenu from './QuickMenu.vue'
import AskForm from './AskForm.vue'
import EndScreen from './EndScreen.vue'
import VideoScreen from './VideoScreen.vue'
import TitleCard from './TitleCard.vue'
import StageLayers from './StageLayers.vue'
import StageNotice from './StageNotice.vue'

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
}>()
/** `newGame`: the end screen asks for the game again from its start, as the library's *New game* starts it. */
const emit = defineEmits<{ leave: []; map: []; newGame: []; ownSettings: [isOwn: boolean] }>()
/** The player's choices: text speed, volumes, inputs. The application keeps them. */
const settings = defineModel<PlayerSettings>('settings', { required: true })
/** The application's language, which the Settings panel offers when the application gives it. */
const languageChoice = defineModel<LanguageChoice>('languageChoice')

const stageLayers = useTemplateRef<InstanceType<typeof StageLayers>>('stageLayers')
const endScreen = useTemplateRef<InstanceType<typeof EndScreen>>('endScreen')
const textBox = useTemplateRef<{ $el: HTMLElement }>('textBox')
const quickMenu = useTemplateRef<{ $el: HTMLElement }>('quickMenu')
const {
    text, scheduler, catalog, remembered, changeHeld, panels, openPanel, isStateShown, snapshot, drawnStage, page, choice, choose, visibleLength,
    isTypingComplete, isAuto, isSkipping, titleCard, choiceTime, errorMessage, isGameLocked, canGoBackNow, isHudShown, goBack, toggleSkipping,
    playingVideo, endVideo, musicVolume, lockedNote, announcement, endingName, endWords, speakerName, speakerX, pageStyles, fullScreenPages,
    boxClasses, boxFrame, plateFrame, pagePlate, chapterTitleClasses, endingClasses, gauges, notice, grid, endingsLine, slotSummaries, saveFile,
    openSlots, pickSlot, asked, typedName, answer, askedNumber, typedNumber, boundsNote, typedNumberNote, isTypedNumberTaken, answerNumber,
    isConfirmingNewGame, isToBeContinued, startNewGame, cancelNewGame, isMenuFolded, running, fromMenu, autoFromMenu, toggleMenu, escapeKey,
    bindings, isMapOffered, isJournalOffered, isFullscreen, toggleFullscreen, backlogLines, openMap, leave, openLog, goBackTo, pickCell, markCell,
    gestures, touchSurroundings, settingsScope, lessMotion, scale, interfaceScale, interfaceStage, boxWidth, menuRight, textScale, quickMenuBottom,
    quickMenuTop, quickMenuTopLeft, gridArea, measureGauges,
} = usePlayer({
    props,
    settings,
    outputs: { leave: () => emit('leave'), map: () => emit('map'), newGame: () => emit('newGame') },
    parts: {
        viewport: useTemplateRef<HTMLElement>('viewport'),
        textBox: () => textBox.value?.$el,
        quickMenu: () => quickMenu.value?.$el,
        stageLayers: () => stageLayers.value,
        endScreen: () => endScreen.value,
    },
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
                :less-motion="lessMotion"
                :music-volume="musicVolume"
            >
                <GaugePanel
                    v-if="gauges.length > 0 && isHudShown"
                    :gauges="gauges"
                    :less-motion="lessMotion"
                    @sizes="measureGauges"
                />
            </StageLayers>
            <VideoScreen
                v-if="playingVideo !== null"
                :video="playingVideo"
                :shows-captions="settings.captions"
                :language="story.project.locale"
                :volume="settings.musicVolume"
                @end="endVideo"
            />
            <!-- Kept while hidden under a panel: shown again, it leaves the focus where closing the panel put it. -->
            <FullScreenText
                v-if="fullScreenPages !== null && fullScreenPages.length > 0"
                v-show="isHudShown"
                :pages="fullScreenPages"
                :visible-length="page === null ? Number.POSITIVE_INFINITY : visibleLength"
                :is-complete="isTypingComplete"
            />
            <TextBox
                v-else-if="page !== null && isHudShown"
                ref="textBox"
                :speaker="speakerName"
                :text="page.text"
                :visible-length="visibleLength"
                :is-complete="isTypingComplete"
                :styles="pageStyles"
                :speaker-x="speakerX"
                :stage-width="interfaceStage.width"
                :box-width="boxWidth"
                :plate-motion="settings.namePlateMotion"
                :plate-place="settings.namePlatePlace"
                :box-classes="boxClasses"
                :box-frame="boxFrame"
                :plate-classes="pagePlate.classes"
                :plate-frame="plateFrame"
                :plate-color="pagePlate.color"
            />
            <!-- A grid's caption, its values filled in: the text box keeps it in view while the grid waits, without the mark to go on. -->
            <TextBox
                v-else-if="grid?.grid.caption !== undefined && isHudShown"
                ref="textBox"
                :speaker="null"
                :text="grid.grid.caption"
                :visible-length="grid.grid.caption.length"
                :is-complete="false"
                :stage-width="interfaceStage.width"
                :box-width="boxWidth"
                :plate-motion="settings.namePlateMotion"
                :plate-place="settings.namePlatePlace"
                :box-classes="boxClasses"
                :box-frame="boxFrame"
            />
            <ChoiceMenu
                v-if="choice !== null && isHudShown"
                :key="choice.id"
                :choice="choice"
                :time="choiceTime"
                :scheduler="scheduler"
                @choose="choose"
            />
            <GridMenu
                v-if="grid !== null && isHudShown"
                :key="grid.grid.id"
                :grid="grid.grid"
                :items="grid.items"
                :catalog="catalog"
                :start="snapshot.counters[grid.grid.counterId] ?? 1"
                :bindings="bindings"
                :area="gridArea"
                :touch-surroundings="touchSurroundings"
                @pick="pickCell"
                @mark="markCell"
            />
            <AskForm
                v-if="asked !== null && isHudShown"
                v-model="typedName"
                field-id="asked-name"
                :label="asked.name"
                :placeholder="asked.defaultName"
                :maxlength="MAXIMUM_ASKED_NAME_LENGTH"
                :confirm-label="text.confirmName"
                @answer="answer"
            />
            <AskForm
                v-if="askedNumber !== null && isHudShown"
                v-model="typedNumber"
                field-id="asked-number"
                :label="askedNumber.counter.name"
                :placeholder="askedNumber.proposed"
                :maxlength="24"
                inputmode="decimal"
                :bounds="boundsNote"
                :note="typedNumberNote"
                :is-taken="isTypedNumberTaken"
                :confirm-label="text.confirmName"
                @answer="answerNumber"
            />
            <!-- Kept while a panel is open, hidden, so that closing the panel gives the focus back to the button that opened it. -->
            <QuickMenu
                v-if="isHudShown || openPanel !== 'none'"
                v-show="isHudShown"
                ref="quickMenu"
                :class="{ low: fullScreenPages !== null }"
                :style="{ '--menu-right': `${menuRight}px`, ...fullScreenPages === null ? { bottom: `${quickMenuBottom}px` } : {} }"
                :bindings="bindings"
                :shows-keys="settings.showKeys"
                :menu-buttons="settings.menuButtons"
                :is-folded="isMenuFolded"
                :running="running"
                :can-go-back="canGoBackNow"
                :is-game-locked="isGameLocked"
                :is-journal-offered="isJournalOffered"
                :is-map-offered="isMapOffered"
                :can-inspect="canInspect"
                :is-state-shown="isStateShown"
                :is-auto="isAuto"
                :is-skipping="isSkipping"
                @back="fromMenu(goBack)"
                @log="fromMenu(openLog)"
                @journal="fromMenu(() => panels.open('journal'))"
                @save="fromMenu(() => openSlots('save'))"
                @load="fromMenu(() => openSlots('load'))"
                @state="fromMenu(panels.toggleState)"
                @auto="autoFromMenu"
                @skip="fromMenu(toggleSkipping)"
                @map="fromMenu(openMap)"
                @settings="fromMenu(() => panels.open('settings'))"
                @fold="toggleMenu"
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
                @change="changeHeld"
                @close="panels.hideState"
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
                @go-back="goBackTo"
            />
            <SettingsPanel
                v-if="openPanel === 'settings'"
                v-model="settings"
                v-model:language-choice="languageChoice"
                :is-fullscreen="isFullscreen"
                :scope="settingsScope"
                @scope="isOwn => emit('ownSettings', isOwn)"
                @close="panels.close"
                @toggle-fullscreen="toggleFullscreen"
            />
            <SaveLoadPanel
                v-if="openPanel === 'save' || openPanel === 'load'"
                :mode="openPanel"
                :slots="slotSummaries"
                :file="saveFile"
                :shows-keys="settings.showKeys"
                @close="panels.close"
                @pick="pickSlot"
            />
            <StageNotice :message="notice" />
            <TitleCard
                :card="titleCard"
                :title-classes="chapterTitleClasses"
            />
            <EndScreen
                v-if="snapshot.step.type === 'end' || errorMessage !== null"
                ref="endScreen"
                :error-message="errorMessage"
                :ending-name="endingName"
                :end-words="endWords"
                :ending-classes="endingClasses"
                :endings-line="endingsLine"
                :is-confirming-new-game="isConfirmingNewGame"
                :is-to-be-continued="isToBeContinued"
                :can-go-back="canGoBackNow"
                :is-map-offered="isMapOffered"
                :leave-label="leaveLabel"
                @new-game="startNewGame"
                @cancel-new-game="cancelNewGame"
                @back="goBack"
                @map="openMap"
                @leave="leave"
            />
        </div>
        <button
            class="leave-button stage-button"
            :aria-label="leaveLabel"
            @click="leave"
        >← <span class="leave-label">{{ leaveLabel }} <kbd
            v-if="settings.showKeys"
            class="stage-key"
        >{{ escapeKey }}</kbd></span></button>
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

/* The player's accessibility settings, over the game's own styles. */
/*
 * Pages come cut in Gelasio. The plainer font draws text about as wide on average, so a page nearly
 * always keeps its two lines; one it draws wider makes the text box grow to hold it.
 */
.readable-font :deep(.textbox .text),
.readable-font :deep(.textbox .text span),
.readable-font :deep(.full-text),
.readable-font :deep(.full-text .paragraph-text span),
.readable-font :deep(.option),
.readable-font :deep(.gauge) {
  font-family: 'Atkinson Hyperlegible', Verdana, 'DejaVu Sans', 'Bitstream Vera Sans', sans-serif !important;
}

/* Over a game's own looks too: a frame or a busy background gives way to a plain box. */
.strong-contrast :deep(.textbox),
.strong-contrast :deep(.speaker),
.strong-contrast :deep(.option),
.strong-contrast :deep(.gauge) {
  border-image: none !important;
  background: #000 !important;
  border: 2px solid rgb(158 234 255 / 0.9) !important;
}

.strong-contrast :deep(.textbox) {
  color: #fff !important;
}

.strong-contrast :deep(.full-text) {
  background: #000;
}

.announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.leave-button {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 6px 12px;
  font: 14px/1.2 system-ui, sans-serif;
  opacity: 0.6;
}

.leave-button:hover,
.leave-button:focus-visible {
  opacity: 1;
}

/* Only the arrow until pointed at, so that it hides little of the stage's corner, a gauge there. */
.leave-button:not(:hover, :focus-visible) .leave-label {
  display: none;
}

/* A screen without a mouse points at nothing: its labels are always shown, its key never. */
@media (hover: none) {
  .leave-button:not(:hover, :focus-visible) .leave-label {
    display: inline;
  }

  .leave-button kbd {
    display: none;
  }
}
</style>
