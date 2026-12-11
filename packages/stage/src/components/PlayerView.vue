<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref, useTemplateRef, watch } from 'vue'
import { describeInput } from '../input/bindings'
import { usePlayerInput } from '../input/usePlayerInput'
import { createSwallowedClicks, createTouchTracker, type TouchSurroundings } from '../input/touchTracker'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale, useMessages, type LanguageChoice } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'
import { storyLocale, storyMessages } from '../i18n/storyMessages'
import type { PlayerSettings } from '../settings/playerSettings'
import { isMissingChapters, hasJournal, MAXIMUM_ASKED_NAME_LENGTH, type PlayableStory, type SaveData } from '@cyberdeck/core'
import type { SaveStore } from '../saveStore'
import BacklogPanel, { type BacklogLine } from './BacklogPanel.vue'
import JournalPanel from './JournalPanel.vue'
import ChoiceMenu from './ChoiceMenu.vue'
import GridMenu from './GridMenu.vue'
import SaveLoadPanel from './SaveLoadPanel.vue'
import SettingsPanel from './SettingsPanel.vue'
import StatePanel from './StatePanel.vue'
import { useFullscreen, useStageScale } from '../player/stageWindow'
import TextBox from './TextBox.vue'
import { LESS_MOTION, useSystemLessMotion, wantsLessMotion } from '../settings/lessMotion'
import { useMediaQueries } from '../app/mediaQuery'
import { useObservedSize } from '../app/observedSize'
import FullScreenText from './FullScreenText.vue'
import GaugePanel from './GaugePanel.vue'
import QuickMenu from './QuickMenu.vue'
import AskForm from './AskForm.vue'
import EndScreen from './EndScreen.vue'
import VideoScreen from './VideoScreen.vue'
import TitleCard from './TitleCard.vue'
import StageLayers from './StageLayers.vue'
import StageNotice from './StageNotice.vue'
import { usePictureSurroundings } from '../player/pictureSurroundings'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { usePlayback, type PlaybackRefusal } from '../playback/usePlayback'
import { useAskedName } from '../player/useAskedName'
import { useAuthorStyles } from '../player/authorStyles'
import { useAskedNumber } from '../player/useAskedNumber'
import { useMenuFolding } from '../player/useMenuFolding'
import { useNewGameQuestion } from '../player/useNewGameQuestion'
import { useNotice } from '../player/useNotice'
import { useCues } from '../player/useCues'
import { usePicturesAhead } from '../player/usePicturesAhead'
import { useProgress } from '../player/useProgress'
import { usePanels } from '../player/usePanels'
import { usePlayerLayout } from '../player/usePlayerLayout'
import { usePlayerScreen } from '../player/usePlayerScreen'
import { usePlayerSession } from '../player/usePlayerSession'
import { useSaves } from '../player/useSaves'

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
     * Whether the settings are this game's own rather than the profile's. When left out, the choice is
     * not offered.
     */
    hasOwnSettings?: boolean
}>()
/** `newGame`: the end screen asks for the game again from its start, as the library's *New game* starts it. */
const emit = defineEmits<{ leave: []; map: []; newGame: []; ownSettings: [isOwn: boolean] }>()
/** The player's choices: text speed, volumes, inputs. The application keeps them. */
const settings = defineModel<PlayerSettings>('settings', { required: true })
/** The application's language, which the Settings panel offers when the application gives it. */
const languageChoice = defineModel<LanguageChoice>('languageChoice')

const locale = useLocale()
const keyboardLayout = useKeyboardLayout()
const text = useMessages(playerMessages)
/** The end screen speaks the game's language, whoever plays it. */
const storyText = computed(() => storyMessages[storyLocale(props.story.project)])
const escapeKey = computed(() => describeInput({ type: 'key', code: 'Escape' }, locale.value, keyboardLayout.value))

const bindings = computed(() => settings.value.bindings)

const { scheduler, clock, now, audio, saveFiles, authorStyles, newSeed, page: playerPage } = usePlayerSurroundings()
const session = usePlayerSession({
    story: props.story,
    page: playerPage,
    now,
    newSeed,
    resumeFrom: () => props.resumeFrom,
    resumesFromMap: () => props.resumesFromMap,
    parts: () => ({ progress: playerProgress, cues, input, playback, prepareAhead, autosave, resume }),
})
const { runtime, catalog, remembered, onActed, changeHeld } = session
const panels = usePanels()
const { openPanel, isStateShown } = panels
/** The text box and the menu hidden, to look at the picture. Any input shows them again. */
const isTextHidden = ref(false)

const playerProgress = useProgress({
    runtime,
    story: () => props.story,
    saveStore: () => props.saveStore,
    now,
    isMissingChapters: () => missingChapters.value,
})
/** What this profile has seen of the game over every playthrough. Loaded before the game starts. */
const { progress, notePlayedNow } = playerProgress
const cues = useCues({
    audio,
    catalog,
    settings: () => settings.value,
    language: () => props.story.project.locale,
    step: () => runtime.snapshot.step,
    page: () => page.value,
    names: {
        speaker: () => speakerName.value,
        asked: () => asked.value?.name ?? null,
        askedNumber: () => askedNumber.value?.counter.name ?? null,
    },
    isSkipping: () => isSkipping.value,
    pauseTyping: () => playback.pauseTyping(),
    resumeTyping: () => playback.resumeTyping(),
    playEffect: cue => stageLayers.value?.playEffect(cue),
})
const { playingVideo, endVideo, replayVoice } = cues
const playback = usePlayback({
    runtime,
    scheduler,
    clock,
    settings: () => settings.value,
    showsTitleCards: () => props.story.project.chapterTitleCards,
    ignoresLocks: () => props.ignoresLocks,
    skipsUnread: () => props.skipsUnread,
    hasReachedEnding: () => progress.value.endingIds.length > 0,
    wasPageRead: playerProgress.wasPageRead,
    isVideoPlaying: () => playingVideo.value !== null,
    isVoicePlaying: () => cues.isVoicePlaying.value,
    wasVoiceHeard: () => cues.wasVoiceHeard.value,
    isPanelOpen: () => openPanel.value !== 'none',
    isTextHidden: () => isTextHidden.value,
    hooks: {
        onActed,
        onDecision: notePlayedNow,
        onChoosing: playerProgress.recordChoosing,
        onWentBack: playerProgress.forgetPendingIfUndone,
        onReturnedToPage: replayVoice,
        onRefused,
    },
})
const {
    snapshot,
    drawnStage,
    page,
    choice,
    visibleLength,
    isTypingComplete,
    isAuto,
    isSkipping,
    titleCard,
    choiceTime,
    errorMessage,
    isGameLocked,
    canGoBackNow,
    isHudShown,
    decide,
    choose,
    advance,
    goBack,
    dismissTitleCard,
    toggleAuto,
    takeOverFromAuto,
    toggleSkipping,
} = playback

const missingChapters = computed(() => isMissingChapters(props.story))
const {
    lockedNote,
    announcement,
    endingName,
    endWords,
    endingsReached,
    speakerName,
    speakerX,
    pageStyles,
    fullScreenPages,
    boxClasses,
    boxFrame,
    plateFrame,
    pagePlate,
    chapterTitleClasses,
    endingClasses,
    logLines,
} = usePlayerScreen({
    story: () => props.story,
    catalog,
    runtime,
    playback,
    isVideoPlaying: () => playingVideo.value !== null,
    askedName: () => asked.value?.name ?? null,
    askedNumberName: () => askedNumber.value?.counter.name ?? null,
    isMissingChapters: () => missingChapters.value,
    endingIdsReached: () => progress.value.endingIds,
    lockMessages: () => text.value,
    endMessages: () => storyText.value,
})
/** Counters shown as bars, as they stand. The snapshot changes whenever one of them may. */
const gauges = computed(() => snapshot.value.stage.gauges.length === 0 ? [] : runtime.gaugesShown())
const { message: notice, show: showNotice } = useNotice(scheduler)
const { slotSummaries, saveFile, autosave, openSlots, pickSlot, resume, writing: autosaving } = useSaves({
    runtime,
    story: () => props.story,
    saveStore: () => props.saveStore,
    now,
    scheduler,
    files: saveFiles,
    newSeed,
    drawStage: stage => stagePictures(stage, catalog, feet.known),
    progress: playerProgress,
    playback,
    replayVoice,
    panels,
    lockedNote: () => lockedNote.value,
    messages: () => text.value,
    showNotice,
})
const { pictures, feet, stagePictures } = usePictureSurroundings()
const { prepareAhead } = usePicturesAhead({
    runtime,
    story: () => props.story,
    catalog,
    scheduler,
    clock,
    readyPicture: url => void pictures.preparePicture(url),
    readyFeet: url => void feet.measure(url),
})

/** A grid of picture buttons, with what its list holds at each place. */
const grid = computed(() => snapshot.value.step.type === 'grid' ? snapshot.value.step : null)
const { asked, typedName, answer } = useAskedName({
    step: () => snapshot.value.step,
    askedNames: () => props.story.project.askedNames,
    answer: typed => decide(() => runtime.answer(typed)),
})
const { askedNumber, typedNumber, boundsNote, typedNumberNote, isTypedNumberTaken, answerNumber } = useAskedNumber({
    step: () => snapshot.value.step,
    counters: () => props.story.project.counters,
    locale: () => props.story.project.locale,
    messages: () => text.value,
    answer: units => decide(() => runtime.answerNumber(units)),
})

useAuthorStyles(authorStyles, () => props.story.project.css, catalog.fonts)
const endScreen = useTemplateRef<InstanceType<typeof EndScreen>>('endScreen')
const { isConfirmingNewGame, isToBeContinued, startNewGame, cancelNewGame } = useNewGameQuestion({
    step: () => snapshot.value.step,
    isMissingChapters: () => missingChapters.value,
    pendingWrites: () => Promise.all([playerProgress.writing(), autosaving()]),
    isLeaving: session.isLeaving,
    startNewGame: () => emit('newGame'),
    focusQuestion: () => endScreen.value?.focusQuestion(),
    focusAsker: () => endScreen.value?.focusAsker(),
})

/**
 * The map, once a choice was reached. For an author testing the story, the map is there from the
 * start, with every path shown.
 */
const isMapOffered = computed(() => props.canOpenMap && (progress.value.points.length > 0 || props.canInspect))
/** The journal is offered once the story shows the player anything. */
const isJournalOffered = computed(() => hasJournal(props.story.project, remembered.value.endingIds))
const { isMenuFolded, running, fromMenu, autoFromMenu, toggleMenu } = useMenuFolding({
    settings,
    step: () => snapshot.value.step,
    isReachedByItself: playback.isReachedByItself,
    isAuto: () => isAuto.value,
    isSkipping: () => isSkipping.value,
    toggleAuto,
    takeOverFromAuto,
})

const stageLayers = useTemplateRef<InstanceType<typeof StageLayers>>('stageLayers')
const systemLessMotion = useSystemLessMotion(useMediaQueries())
const lessMotion = computed(() => wantsLessMotion(settings.value.motion, systemLessMotion.value))

provide(LESS_MOTION, lessMotion)

/**
 * `time away` counts from when the player last decided something or left the game, even after a long
 * while on its end screen. Opening the map notes the time. So does hiding or closing the window, as
 * far as the browser lets the write finish: phones often close an app hidden in the background
 * without warning.
 */
function openMap() {
    notePlayedNow()
    emit('map')
}

function leave() {
    notePlayedNow()
    emit('leave')
}

function onRefused(refusal: PlaybackRefusal) {
    showNotice(refusal === 'locked' ? lockedNote.value ?? '' : text.value.skipsReadTextOnly)
}

const backlogLines = ref<BacklogLine[]>([])

function openLog() {
    backlogLines.value = logLines()
    panels.open('log')
}

/** A stop of the log picked: the story goes back there, and the log closes, unless a lock holds it. */
function goBackTo(stopIndex: number) {
    if (playback.goBackTo(stopIndex)) {
        panels.close()
    }
}

/** A tile of the grid picked: its counter takes its number. */
function pickCell(number: number) {
    decide(() => runtime.pickCell(number))
}

/** A tile of a grid that marks, right-clicked or F: its marking counter takes its number. */
function markCell(number: number) {
    decide(() => runtime.pickCell(number, true))
}

const input = usePlayerInput({
    clock,
    bindings: () => bindings.value,
    panels,
    isTextHidden,
    state: {
        isConfirmingNewGame: () => isConfirmingNewGame.value,
        isHudShown: () => isHudShown.value,
        isVideoPlaying: () => playingVideo.value !== null,
        isTitleCardShown: () => titleCard.value !== null,
        isSkipping: () => isSkipping.value,
        isJournalOffered: () => isJournalOffered.value,
        isMapOffered: () => isMapOffered.value,
        isAtEnd: () => snapshot.value.step.type === 'end',
    },
    commands: {
        advance,
        goBack,
        toggleAuto,
        takeOverFromAuto,
        toggleSkipping,
        stopSkipping: playback.stopSkipping,
        dismissTitleCard,
        endVideo,
        toggleMenu,
        openLog,
        openSlots: mode => void openSlots(mode),
        openMap,
        toggleFullscreen: () => toggleFullscreen(),
        leave,
        cancelNewGame: () => void cancelNewGame(),
    },
})

/** Shared with the grid's tiles, whose long press may come to the stage as a click. */
const touchSurroundings: TouchSurroundings = { scheduler, clicks: createSwallowedClicks(clock) }
/**
 * A finger on the stage. A tap is the browser's click, and a long press does the right button's
 * action. A swipe to the right goes back, and a swipe to the left moves on. A touch starting on a
 * button, a field or a grid's tile is left to it, and an open panel handles its own touches.
 */
const touch = createTouchTracker({
    accepts: event =>
        openPanel.value === 'none'
        && !(event.target instanceof Element && event.target.closest('button, input, select, textarea, a, label, [role="grid"]') !== null),
    onLongPress: input.longPress,
    onSwipe: input.swipe,
}, touchSurroundings)

function onScreenClick(event: MouseEvent) {
    input.click({ button: event.button, timeStamp: event.timeStamp, followsGesture: touch.swallowsClick() })
}

/** The right button opens no browser menu over the game: it does what it is bound to. */
function onContextMenu(event: MouseEvent) {
    event.preventDefault()
    input.openContextMenu(touch.isFromTouch(event))
}

function onWheel(event: WheelEvent) {
    input.turnWheel(event.deltaY, event.timeStamp)
}

const viewport = useTemplateRef<HTMLElement>('viewport')
const scale = useStageScale(viewport)
const { isFullscreen, toggleFullscreen } = useFullscreen(() => showNotice(text.value.fullscreenUnavailable))

const {
    interfaceScale,
    interfaceStage,
    boxWidth,
    menuRight,
    textScale,
    quickMenuBottom,
    quickMenuTop,
    quickMenuTopLeft,
    gridArea,
    measureTextBox,
    measureQuickMenu,
    measureGauges,
} = usePlayerLayout({
    settings: () => settings.value,
    isChoiceBelow: () => choice.value?.below === true,
    isMenuFolded: () => isMenuFolded.value,
    hasGauges: () => gauges.value.length > 0,
    grid: () => grid.value?.grid ?? null,
})
const textBox = useTemplateRef<{ $el: HTMLElement }>('textBox')
const quickMenu = useTemplateRef<{ $el: HTMLElement }>('quickMenu')

const textBoxSize = useObservedSize(() => textBox.value?.$el)
const quickMenuSize = useObservedSize(() => quickMenu.value?.$el)

watch(textBoxSize, size => measureTextBox(size?.height ?? null))
watch(quickMenuSize, size => measureQuickMenu(size?.height ?? null))

onMounted(session.start)
onUnmounted(() => touch.dispose())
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
            @click="onScreenClick"
            @contextmenu="onContextMenu"
            @wheel.passive="onWheel"
            @pointerdown="touch.onPointerDown"
            @pointermove="touch.onPointerMove"
            @pointerup="touch.onPointerUp"
            @pointercancel="touch.onPointerCancel"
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
                :music-volume="playingVideo === null ? settings.musicVolume : 0"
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
                :scope="hasOwnSettings === undefined ? null : { gameName: story.project.name, isOwn: hasOwnSettings }"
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
                :endings-line="story.project.endings.length > 0 ? storyText.endingsReached(endingsReached.reached, endingsReached.counted) : null"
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
