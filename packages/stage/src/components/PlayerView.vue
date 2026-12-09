<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref, useTemplateRef, watch } from 'vue'
import { describeInput, firstKeyOf, isPlainKeyPress, type PlayerAction } from '../input/bindings'
import { usePlayerInput, type PlayerPanel } from '../input/usePlayerInput'
import { createSwallowedClicks, createTouchTracker, type TouchSurroundings } from '../input/touchTracker'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale, useMessages, type LanguageChoice } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'
import { storyLocale, storyMessages } from '../i18n/storyMessages'
import { drawnTextScale, type PlayerSettings } from '../settings/playerSettings'
import {
  createStageCatalog,
  minutesAway,
  countedEndingCount,
  isMissingChapters,
  hasJournal,
  checkAuthorCss,
  normalizeName,
  RESERVED_STYLE_NAMES,
  styleClassName,
  StoryRuntime,
  MAXIMUM_ASKED_NAME_LENGTH,
  type PlayableStory,
  type SaveData,
  type StoredPage,
  type HeldChange,
} from '@cyberdeck/core'
import type { SaveStore } from '../saveStore'
import { stagePicture } from '../stagePicture'
import { STAGE_HEIGHT, STAGE_WIDTH, TEXTBOX_PADDING, textboxWidth } from '../textboxLayout'
import BacklogPanel, { type BacklogLine } from './BacklogPanel.vue'
import JournalPanel from './JournalPanel.vue'
import ChoiceMenu from './ChoiceMenu.vue'
import GridMenu, { gridTileSize } from './GridMenu.vue'
import SaveLoadPanel from './SaveLoadPanel.vue'
import SettingsPanel from './SettingsPanel.vue'
import StatePanel from './StatePanel.vue'
import MusicPlayer from './MusicPlayer.vue'
import StageView from './StageView.vue'
import { useFullscreen, useStageScale } from './stageWindow'
import TextBox from './TextBox.vue'
import { LESS_MOTION, useSystemLessMotion, wantsLessMotion } from '../settings/lessMotion'
import { useMediaQueries } from '../app/mediaQuery'
import FullScreenText from './FullScreenText.vue'
import GaugePanel from './GaugePanel.vue'
import { GAUGE_INSET, type GaugeStackSizes } from './gaugeLayout'
import { usePictureSurroundings } from './pictureSurroundings'
import { usePlayback, type PlaybackRefusal } from '../playback/usePlayback'
import { createBrowserClock, createBrowserScheduler, currentDate } from '../platform/browserTimers'
import { createBrowserAudio } from '../platform/browserAudio'
import { createBrowserSaveFiles } from '../platform/browserSaveFiles'
import { useAskedName } from '../player/useAskedName'
import { useAskedNumber } from '../player/useAskedNumber'
import { useMenuFolding } from '../player/useMenuFolding'
import { useNewGameQuestion } from '../player/useNewGameQuestion'
import { useNotice } from '../player/useNotice'
import { useCues } from '../player/useCues'
import { usePicturesAhead } from '../player/usePicturesAhead'
import { useProgress } from '../player/useProgress'
import { useSaves } from '../player/useSaves'
import { flashAnimation, shakeAnimation, type StageEffectCue } from '../player/stageEffects'
import type { StyledPart } from '../textRuns'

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
/**
 * The key a menu's button shows beside its name, when the player asks for keys (`showKeys`). Empty
 * for none.
 */
function menuKey(action: PlayerAction): string {
  const key = settings.value.showKeys ? firstKeyOf(settings.value.bindings, action) : undefined
  return key === undefined ? '' : describeInput(key, locale.value, keyboardLayout.value)
}

const bindings = computed(() => settings.value.bindings)

const runtime = new StoryRuntime(props.story)
const catalog = createStageCatalog(props.story)
const openPanel = ref<PlayerPanel>('none')
/** The text box and the menu hidden, to look at the picture. Any input shows them again. */
const isTextHidden = ref(false)
const videoElement = useTemplateRef<HTMLVideoElement>('video')

const scheduler = createBrowserScheduler()
const clock = createBrowserClock()
const now = currentDate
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
  audio: createBrowserAudio(),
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
  playEffect,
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
  screenful,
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

/**
 * The reason the player is told why they cannot go back, save or load. Null while nothing is locked.
 * A part played as a game, `[game mode]`, or forward only, `[no going back]`, locks them. A lock
 * `until an ending` lifts once the player has reached an ending of the game.
 */
const lockedNote = computed((): string | null => {
  const lock = playback.lock.value
  return lock === null ? null
    : lock === 'gameMode' ? text.value.gameModeLocked
    : text.value.storyLocked(snapshot.value.stage.noGoingBack === 'untilEnding')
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
  files: createBrowserSaveFiles(),
  drawStage: stage => stagePicture(stage, catalog, feet.known),
  progress: playerProgress,
  playback,
  replayVoice,
  openPanel,
  lockedNote: () => lockedNote.value,
  messages: () => text.value,
  showNotice,
})
const { pictures, feet } = usePictureSurroundings()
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
const askInput = useTemplateRef<HTMLInputElement>('askInput')
watch(askInput, input => input?.focus())

const { askedNumber, typedNumber, boundsNote, typedNumberNote, isTypedNumberTaken, answerNumber } = useAskedNumber({
  step: () => snapshot.value.step,
  counters: () => props.story.project.counters,
  locale: () => props.story.project.locale,
  messages: () => text.value,
  answer: units => decide(() => runtime.answerNumber(units)),
})
const numberInput = useTemplateRef<HTMLInputElement>('numberInput')
watch(numberInput, input => input?.focus())
/** A character's name, which may be one the player gave: `{Hero}`. */
const characterName = (characterId: string) => runtime.withValues(catalog.characterName(characterId))
/** The styled parts of a page, with the properties of their styles. */
function stylesOf(shownPage: StoredPage): StyledPart[] {
  return (shownPage.styles ?? []).map(span => {
    const style = stylesById.value.get(span.styleId)
    return {
      start: span.start,
      end: span.end,
      properties: style?.properties ?? [],
      ...(style === undefined ? {} : { authorClass: `author-${styleClassName(style.name)}` }),
    }
  })
}
const stylesById = computed(() => new Map(props.story.project.styles.map(style => [style.id, style])))

/**
 * The game's own CSS, checked again here since games are downloaded: added to the page while the
 * story plays, as a stylesheet of its own, and taken away after.
 */
const authorSheet = new CSSStyleSheet()
document.adoptedStyleSheets = [...document.adoptedStyleSheets, authorSheet]
watch(() => props.story.project.css, css => authorSheet.replaceSync(checkAuthorCss(css).css), { immediate: true })

/**
 * The game's fonts, which its CSS names. They are read as bytes and given to the page, so nothing is
 * loaded from elsewhere. They are taken away with the story. A font that cannot be read leaves its
 * text in another font.
 */
const loadedFonts: FontFace[] = []
let isLeaving = false
async function loadFonts() {
  for (const font of catalog.fonts) {
    try {
      const face = new FontFace(font.name, await (await fetch(font.url)).arrayBuffer())
      await face.load()
      if (isLeaving) {
        return
      }
      document.fonts.add(face)
      loadedFonts.push(face)
    } catch {
      // The text shows in the next font of the CSS, or the text box's.
    }
  }
}
void loadFonts()
const pageStyles = computed(() => page.value === null ? [] : stylesOf(page.value))
/** In full-screen text, the pages of the screen, up to the one shown. Null in a text box. */
const fullScreenPages = computed(() => snapshot.value.stage.textMode !== 'full'
  ? null
  : screenful.value.map(shownPage => ({
    id: shownPage.id,
    speaker: shownPage.speakerId === null ? null : characterName(shownPage.speakerId),
    speakerClasses: plateLooksOf(shownPage.speakerId).classes,
    speakerColor: plateLooksOf(shownPage.speakerId).color,
    text: shownPage.text,
    styles: stylesOf(shownPage),
  })))
/** Where the speaker stands, for the name plate to sit above. Null when the speaker is not on stage. */
const speakerX = computed(() => snapshot.value.stage.characters.find(onStage => onStage.characterId === page.value?.speakerId)?.x ?? null)
const speakerName = computed(() => page.value?.speakerId == null ? null : characterName(page.value.speakerId))
const musicUrl = computed(() => snapshot.value.stage.musicId === null ? null : catalog.musicUrl(snapshot.value.stage.musicId))
/**
 * What screen readers announce. Nothing is announced while a video plays. Otherwise:
 * - each page whole as it appears, not letter by letter as it is typed;
 * - the options of a choice;
 * - the name asked for;
 * - the end.
 */
// eslint-disable-next-line vue/return-in-computed-property -- the switch covers every type of step, which TypeScript checks
const announcement = computed(() => {
  const step = snapshot.value.step
  if (playingVideo.value !== null) {
    return ''
  }
  switch (step.type) {
    case 'page':
      return speakerName.value === null ? step.page.text : `${speakerName.value}: ${step.page.text}`
    case 'choice':
      return step.choice.options.map(option => option.text).join(' / ')
    case 'ask':
      return asked.value?.name ?? ''
    case 'askNumber':
      return askedNumber.value?.counter.name ?? ''
    case 'end':
      return errorMessage.value ?? endingName.value ?? endWords.value
  }
})
const missingChapters = computed(() => isMissingChapters(props.story))
/**
 * What an end without an ending says. Usually that is the end. In a game missing chapters, it says
 * the story goes on, in the words the story last gave with `[to be continued: …]` or else in the
 * default words.
 */
const endWords = computed(() => missingChapters.value
  ? snapshot.value.stage.continuedText ?? storyText.value.toBeContinued
  : storyText.value.theEnd)
const endingName = computed(() => {
  const step = snapshot.value.step
  return step.type === 'end' && step.endingId !== null
    ? (props.story.project.endings.find(ending => ending.id === step.endingId)?.name ?? null)
    : null
})

const newGameButton = useTemplateRef<HTMLButtonElement>('newGameButton')
const cancelNewGameButton = useTemplateRef<HTMLButtonElement>('cancelNewGameButton')
const { isConfirmingNewGame, isToBeContinued, startNewGame, cancelNewGame } = useNewGameQuestion({
  step: () => snapshot.value.step,
  isMissingChapters: () => missingChapters.value,
  pendingWrites: () => Promise.all([playerProgress.writing(), autosaving()]),
  isLeaving: () => isLeaving,
  startNewGame: () => emit('newGame'),
  focusQuestion: () => cancelNewGameButton.value?.focus(),
  focusAsker: () => newGameButton.value?.focus(),
})

/**
 * The map, once a choice was reached. For an author testing the story, the map is there from the
 * start, with every path shown.
 */
const isMapOffered = computed(() => props.canOpenMap && (progress.value.points.length > 0 || props.canInspect))
/** The looks of a reserved style, `chapter title` or `ending`: its properties, and its class in the game's CSS. */
function reservedStyleClasses(styleName: string): string[] {
  const style = props.story.project.styles.find(candidate => normalizeName(candidate.name) === normalizeName(styleName))
  return [...(style?.properties ?? []).map(property => `style-${property}`), `author-${styleClassName(styleName)}`]
}

/** The text box as the game draws it: its style `text box`, the class `.text-box`, its picture frame. */
const boxClasses = computed(() => reservedStyleClasses(RESERVED_STYLE_NAMES.textBox))
const boxFrame = computed(() => catalog.frameUrl('textBox'))
const plateFrame = computed(() => catalog.frameUrl('namePlate'))
const plateClasses = computed(() => reservedStyleClasses(RESERVED_STYLE_NAMES.namePlate))
/**
 * A speaker's plate: the style `name plate` and the class `.name-plate`, then the character's own
 * style or class, `.marie`, and the colour given to their name.
 */
function plateLooksOf(characterId: string | null): { classes: string[]; color: string | null } {
  return characterId === null
    ? { classes: [], color: null }
    : {
        classes: [...plateClasses.value, ...reservedStyleClasses(catalog.characterName(characterId))],
        color: catalog.nameColor(characterId),
      }
}
const pagePlate = computed(() => plateLooksOf(page.value?.speakerId ?? null))

const endingsReached = computed(() => props.story.project.endings.filter(ending => progress.value.endingIds.includes(ending.id)).length)
/** The endings players are told of: those of chapters the game keeps quiet about only once reached. */
const endingsCounted = computed(() =>
  countedEndingCount(props.story.project.endings, props.story.uncountedEndingIds, progress.value.endingIds),
)

/** The state of the story beside the stage, for an author testing it. */
const isStateShown = ref(false)
/** What the profile remembers and the endings it has seen, read again whenever the story moves. */
const remembered = computed(() => {
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- reading the snapshot makes this recompute whenever the story moves
  snapshot.value
  return { memoryIds: runtime.memoryIds, endingIds: runtime.endingIds }
})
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
const foldButton = useTemplateRef<HTMLButtonElement>('foldButton')

/**
 * A button folded away hands the focus to ☰ before it goes: the focus stays on the menu, and a panel
 * the button opened from the keyboard gives the focus back there.
 */
watch(isMenuFolded, isFolded => {
  const focused = document.activeElement
  if (isFolded && focused instanceof HTMLElement && focused !== foldButton.value && quickMenu.value?.contains(focused) === true) {
    foldButton.value?.focus({ preventScroll: true })
  }
})

/**
 * What ☰ tells screen readers: whether auto mode or skipping moves the story. Its glow shows the same
 * on screen, so the story never runs unseen behind a folded menu.
 */
const foldButtonLabel = computed(() => text.value.menuButton(running.value))

const sceneElement = useTemplateRef<HTMLElement>('scene')
const flashElement = useTemplateRef<HTMLElement>('flash')
const systemLessMotion = useSystemLessMotion(useMediaQueries())
const lessMotion = computed(() => wantsLessMotion(settings.value.motion, systemLessMotion.value))
provide(LESS_MOTION, lessMotion)

/** Shakes the scene or flashes over it, as the story's cue asks. */
function playEffect(cue: StageEffectCue) {
  if (cue.type === 'shake') {
    const animation = shakeAnimation(cue, lessMotion.value)
    if (animation !== null) {
      sceneElement.value?.animate(animation.keyframes, animation.options)
    }
  } else {
    const animation = flashAnimation(cue, lessMotion.value)
    flashElement.value?.animate(animation.keyframes, animation.options)
  }
}

/**
 * Starts the video once it is shown. A browser that refuses to play sound before a click plays it
 * muted, so that it still plays.
 */
watch(videoElement, element => {
  if (element !== null) {
    element.volume = settings.value.musicVolume
    element.play().catch(() => {
      element.muted = true
      return element.play()
    }).catch(endVideo)
  }
})

/** After each runtime action: a new page or choice silences the one before, then plays its cues, is read aloud and autosaves. */
function onActed(isNewStep: boolean) {
  if (isNewStep) {
    cues.leaveStep()
  }
  cues.playCues(runtime.takeCues())
  if (isNewStep) {
    cues.readAloud()
    playerProgress.recordStep()
    prepareAhead()
  }
  if (isNewStep && runtime.snapshot.step.type !== 'end') {
    autosave()
  }
}

/**
 * `time away` counts from when the player last decided something or left the game, even after a long
 * while on its end screen. Opening the map notes the time. So does hiding or closing the window, as
 * far as the browser lets the write finish: phones often close an app hidden in the background
 * without warning.
 */
function notePlayedWhenHidden() {
  if (document.visibilityState === 'hidden') {
    notePlayedNow()
  }
}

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
  backlogLines.value = runtime.backlog().map(entry => entry.type === 'page'
    ? {
      stopIndex: entry.stopIndex,
      speaker: entry.page.speakerId === null ? null : characterName(entry.page.speakerId),
      text: entry.page.text,
      styles: stylesOf(entry.page),
      isChoice: false,
    }
    : { stopIndex: entry.stopIndex, speaker: null, text: entry.optionText, styles: [], isChoice: true })
  openPanel.value = 'log'
}

/** A stop of the log picked: the story goes back there, and the log closes, unless a lock holds it. */
function goBackTo(stopIndex: number) {
  if (playback.goBackTo(stopIndex)) {
    openPanel.value = 'none'
  }
}

/**
 * A value an author changed by hand in the State panel: the story reads it from now on, and what the
 * profile remembers or has seen is kept for the next previews, as a player's would be.
 */
function changeHeld(change: HeldChange) {
  playback.applyChange(change)
  playerProgress.recordHeldChange(change)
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
  openPanel,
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

function onKeydown(event: KeyboardEvent) {
  const target = event.target
  const isTaken = input.pressKey({
    code: event.code,
    timeStamp: event.timeStamp,
    isRepeat: event.repeat,
    isPlain: isPlainKeyPress(event),
    focus: target instanceof HTMLInputElement && target.type === 'text' ? 'textField'
      : target instanceof HTMLButtonElement ? 'button' : 'other',
  })
  if (isTaken) {
    event.preventDefault()
  }
}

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

/** The side buttons of a mouse would navigate the browser history: their default is cancelled on press and release. */
function onMouseDown(event: MouseEvent) {
  if (input.pressButton(event.button)) {
    event.preventDefault()
  }
}

function onMouseUp(event: MouseEvent) {
  if (input.releaseButton(event.button)) {
    event.preventDefault()
  }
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

/**
 * How many times larger the interface is drawn: the text box, menus and panels. They are laid out on
 * a stage this many times smaller, then scaled up by as much over the pictures, which keep the whole
 * stage. So everything in the interface grows, a game's own CSS included, and its layout fits the
 * smaller stage.
 */
const interfaceScale = computed(() => settings.value.interfaceScale)
const interfaceStage = computed(() => ({ width: STAGE_WIDTH / interfaceScale.value, height: STAGE_HEIGHT / interfaceScale.value }))
/** The text box's width, padding included, which the menu, a choice drawn below and a grid follow. */
const boxWidth = computed(() => textboxWidth(interfaceStage.value.width))
/** The menu's right end over the end of the text's lines. */
const menuRight = computed(() => (interfaceStage.value.width - boxWidth.value) / 2 + TEXTBOX_PADDING)
/** In the interface's pixels, which are already drawn at its size. */
const textScale = computed(() => drawnTextScale(settings.value) / interfaceScale.value)

/**
 * The menu stays above the text box, which grows when the player chooses larger text. Without a text
 * box, the menu keeps its place on the stage whatever the interface's size. The exception is a
 * choice drawn below: it takes the text box's place, and the menu stays above it.
 */
const QUICK_MENU_BOTTOM = 310
const textBox = useTemplateRef<{ $el: HTMLElement }>('textBox')
const quickMenu = useTemplateRef<HTMLElement>('quickMenu')
const textBoxTop = ref<number | null>(null)
const quickMenuHeight = ref(0)
observeHeight(() => textBox.value?.$el, height => {
  textBoxTop.value = height === null ? null : 48 + height + 26
})
observeHeight(() => quickMenu.value, height => {
  quickMenuHeight.value = height ?? 0
})
const quickMenuBottom = computed(() =>
  Math.max(choice.value?.below === true ? QUICK_MENU_BOTTOM : QUICK_MENU_BOTTOM / interfaceScale.value, textBoxTop.value ?? 0),
)
/** Where the menu's top edge stands over the bottom: what goes above it (options, gauges, a grid) stays clear of its rows. */
const quickMenuTop = computed(() => quickMenuBottom.value + quickMenuHeight.value)
/** The menu's top edge on the stage's left: folded, it keeps only ☰, at its right end, and the left is free down to its row. */
const quickMenuTopLeft = computed(() => isMenuFolded.value ? quickMenuBottom.value : quickMenuTop.value)

/** Follows the height of an element while it is shown. Null once it is gone. */
function observeHeight(element: () => unknown, onHeight: (height: number | null) => void) {
  const observer = new ResizeObserver(([entry]) => {
    if (entry !== undefined) {
      onHeight((entry.target as HTMLElement).offsetHeight)
    }
  })
  watch(element, (current, previous) => {
    if (previous instanceof HTMLElement) {
      observer.unobserve(previous)
    }
    if (current instanceof HTMLElement) {
      observer.observe(current)
    } else {
      onHeight(null)
    }
  })
  onUnmounted(() => observer.disconnect())
}

/** The size of each gauge stack shown, as they measure it. */
const gaugeStackSizes = ref<GaugeStackSizes>({})

/**
 * How far the gauges' stacks reach into the stage. The top stacks are measured from the top edge.
 * The bottom stacks stand above the menu, folded or not, and are measured from the bottom edge.
 * The widest stack is measured from its side. Where no stack stands, 0.
 */
const gaugeReach = computed(() => {
  const reach = { top: 0, bottom: 0, side: 0 }
  for (const [place, size] of Object.entries(gaugeStackSizes.value)) {
    reach.side = Math.max(reach.side, GAUGE_INSET.side + size.width)
    if (place.startsWith('top')) {
      reach.top = Math.max(reach.top, GAUGE_INSET.top + size.height)
    } else {
      const menuTop = place.endsWith('left') ? quickMenuTopLeft.value : quickMenuTop.value
      reach.bottom = Math.max(reach.bottom, menuTop + GAUGE_INSET.aboveMenu + size.height)
    }
  }
  return reach
})
/** Between a grid and what stands around it: the stage's top edge, the gauges, the menu. */
const GRID_MARGIN = { top: 40, around: 24 }

/**
 * The grid of a `[grid]` takes the stage above the menu, at most as wide as the text box, and stays
 * clear of the gauges. It fits either between their stacks or across the stage below and above them,
 * whichever draws its tiles larger.
 */
const gridArea = computed(() => {
  const menuGap = quickMenuTop.value + GRID_MARGIN.around
  const full = {
    width: boxWidth.value,
    top: GRID_MARGIN.top,
    height: Math.max(120, interfaceStage.value.height - GRID_MARGIN.top - menuGap),
  }
  if (gauges.value.length === 0 || grid.value === null) {
    return full
  }
  const reach = gaugeReach.value
  const between = { ...full, width: Math.min(full.width, interfaceStage.value.width - 2 * (reach.side + GRID_MARGIN.around)) }
  const top = Math.max(GRID_MARGIN.top, reach.top + GRID_MARGIN.around)
  const across = {
    ...full,
    top,
    height: Math.max(120, interfaceStage.value.height - top - Math.max(menuGap, reach.bottom + GRID_MARGIN.around)),
  }
  const { columns, rows } = grid.value.grid
  return gridTileSize(between, columns, rows) >= gridTileSize(across, columns, rows) ? between : across
})

onMounted(async () => {
  input.startListening()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  await playerProgress.load()
  // Left while the progress was read: nothing to start, and no listener the unmounting could remove.
  if (isLeaving) {
    return
  }
  window.addEventListener('pagehide', notePlayedNow)
  document.addEventListener('visibilitychange', notePlayedWhenHidden)
  runtime.useClock({ now, minutesAway: minutesAway(progress.value, now()) })
  runtime.useMemory(progress.value)
  runtime.useLasting(progress.value.lasting ?? { decisions: {}, counters: {} })
  if (props.resumeFrom === null) {
    decide(() => runtime.start())
  } else {
    resume(props.resumeFrom, props.resumesFromMap)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('mousedown', onMouseDown)
  window.removeEventListener('mouseup', onMouseUp)
  window.removeEventListener('pagehide', notePlayedNow)
  document.removeEventListener('visibilitychange', notePlayedWhenHidden)
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== authorSheet)
  isLeaving = true
  loadedFonts.forEach(face => document.fonts.delete(face))
  touch.dispose()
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
      <div
        ref="scene"
        class="scene"
        :style="{ width: `${STAGE_WIDTH}px`, height: `${STAGE_HEIGHT}px`, scale: 1 / interfaceScale }"
      >
        <StageView
          :stage="drawnStage"
          :catalog="catalog"
          :scheduler="scheduler"
        />
      </div>
      <GaugePanel
        v-if="gauges.length > 0 && isHudShown"
        :gauges="gauges"
        :less-motion="lessMotion"
        @sizes="sizes => { gaugeStackSizes = sizes }"
      />
      <div
        class="cover"
        :style="{
          background: snapshot.stage.cover === 'white' ? '#fff' : '#000',
          opacity: snapshot.stage.cover === null ? 0 : 1,
          transitionDuration: `${snapshot.stage.coverFadeMs}ms`,
        }"
      />
      <div
        ref="flash"
        class="flash"
      />
      <MusicPlayer
        :url="musicUrl"
        :volume="playingVideo === null ? settings.musicVolume : 0"
      />
      <div
        v-if="playingVideo !== null"
        class="video-screen"
      >
        <video
          ref="video"
          :src="playingVideo.url"
          playsinline
          @ended="endVideo"
          @error="endVideo"
        >
          <track
            v-if="playingVideo.captionsUrl !== null && settings.captions"
            kind="captions"
            :src="playingVideo.captionsUrl"
            :srclang="story.project.locale"
            default
          >
        </video>
      </div>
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
      <form
        v-if="asked !== null && isHudShown"
        class="ask"
        @click.stop
        @submit.prevent="answer"
      >
        <label
          class="ask-label"
          for="asked-name"
        >{{ asked.name }}</label>
        <input
          id="asked-name"
          ref="askInput"
          v-model="typedName"
          class="ask-input"
          type="text"
          autocomplete="off"
          :maxlength="MAXIMUM_ASKED_NAME_LENGTH"
          :placeholder="asked.defaultName"
          @keydown.enter.prevent="answer"
        >
        <button
          class="ask-button"
          type="submit"
        >{{ text.confirmName }}</button>
      </form>
      <form
        v-if="askedNumber !== null && isHudShown"
        class="ask"
        @click.stop
        @submit.prevent="answerNumber"
      >
        <label
          class="ask-label"
          for="asked-number"
        >{{ askedNumber.counter.name }}</label>
        <span
          v-if="boundsNote !== ''"
          class="ask-bounds"
        >
          {{ boundsNote }}
        </span>
        <input
          id="asked-number"
          ref="numberInput"
          v-model="typedNumber"
          class="ask-input"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          maxlength="24"
          :placeholder="askedNumber.proposed"
          aria-describedby="asked-number-note"
          @keydown.enter.prevent="answerNumber"
        >
        <span
          id="asked-number-note"
          class="ask-note"
          :class="{ refused: !isTypedNumberTaken }"
          aria-live="polite"
        >{{ typedNumberNote }}</span>
        <button
          class="ask-button"
          type="submit"
          :disabled="!isTypedNumberTaken"
        >{{ text.confirmName }}</button>
      </form>
      <!-- Kept while a panel is open, hidden, so that closing the panel gives the focus back to the button that opened it. -->
      <div
        v-if="isHudShown || openPanel !== 'none'"
        v-show="isHudShown"
        ref="quickMenu"
        class="quick-menu"
        :class="{ low: fullScreenPages !== null }"
        :style="{ '--menu-right': `${menuRight}px`, ...fullScreenPages === null ? { bottom: `${quickMenuBottom}px` } : {} }"
      >
        <div
          v-if="!isMenuFolded"
          class="menu-buttons"
        >
          <button
            class="quick-button"
            :disabled="!canGoBackNow"
            @click.stop="fromMenu(goBack)"
          >{{ text.back }}<kbd
            v-if="menuKey('back')"
            aria-hidden="true"
          >{{ menuKey('back') }}</kbd></button>
          <button
            class="quick-button"
            @click.stop="fromMenu(openLog)"
          >{{ text.log }}<kbd
            v-if="menuKey('log')"
            aria-hidden="true"
          >{{ menuKey('log') }}</kbd></button>
          <button
            v-if="isJournalOffered"
            class="quick-button"
            @click.stop="fromMenu(() => { openPanel = 'journal' })"
          >{{ text.journal }}<kbd
            v-if="menuKey('journal')"
            aria-hidden="true"
          >{{ menuKey('journal') }}</kbd></button>
          <button
            class="quick-button"
            :disabled="isGameLocked"
            @click.stop="fromMenu(() => openSlots('save'))"
          >{{ text.save }}<kbd
            v-if="menuKey('save')"
            aria-hidden="true"
          >{{ menuKey('save') }}</kbd></button>
          <button
            class="quick-button"
            :disabled="isGameLocked"
            @click.stop="fromMenu(() => openSlots('load'))"
          >{{ text.load }}<kbd
            v-if="menuKey('load')"
            aria-hidden="true"
          >{{ menuKey('load') }}</kbd></button>
          <button
            v-if="canInspect"
            class="quick-button"
            :class="{ active: isStateShown }"
            :aria-pressed="isStateShown"
            @click.stop="fromMenu(() => { isStateShown = !isStateShown })"
          >{{ text.state }}</button>
          <button
            class="quick-button auto-button"
            :class="{ active: isAuto }"
            :aria-pressed="isAuto"
            @click.stop="autoFromMenu"
          >{{ text.auto }}<kbd
            v-if="menuKey('auto')"
            aria-hidden="true"
          >{{ menuKey('auto') }}</kbd></button>
          <button
            class="quick-button"
            :class="{ active: isSkipping }"
            :aria-pressed="isSkipping"
            @click.stop="fromMenu(toggleSkipping)"
          >{{ text.skip }}<kbd
            v-if="menuKey('skip')"
            aria-hidden="true"
          >{{ menuKey('skip') }}</kbd></button>
          <button
            v-if="isMapOffered"
            class="quick-button"
            @click.stop="fromMenu(openMap)"
          >{{ text.map }}<kbd
            v-if="menuKey('map')"
            aria-hidden="true"
          >{{ menuKey('map') }}</kbd></button>
          <button
            class="quick-button"
            @click.stop="fromMenu(() => { openPanel = 'settings' })"
          >{{ text.settings }}<kbd
            v-if="menuKey('settings')"
            aria-hidden="true"
          >{{ menuKey('settings') }}</kbd></button>
        </div>
        <button
          v-if="settings.menuButtons !== 'always'"
          ref="foldButton"
          class="quick-button fold-button"
          :class="{ lit: isAuto || isSkipping }"
          :aria-label="foldButtonLabel"
          :aria-expanded="!isMenuFolded"
          @click.stop="toggleMenu"
        >
          <span aria-hidden="true">☰</span><kbd
            v-if="menuKey('foldMenu')"
            aria-hidden="true"
          >{{ menuKey('foldMenu') }}</kbd>
        </button>
      </div>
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
        @close="isStateShown = false"
      />
      <JournalPanel
        v-if="openPanel === 'journal'"
        :story="story"
        :snapshot="snapshot"
        :ending-ids="remembered.endingIds"
        :shows-keys="settings.showKeys"
        @close="openPanel = 'none'"
      />
      <BacklogPanel
        v-if="openPanel === 'log'"
        :lines="backlogLines"
        :locked-note="lockedNote"
        :shows-keys="settings.showKeys"
        @close="openPanel = 'none'"
        @go-back="goBackTo"
      />
      <SettingsPanel
        v-if="openPanel === 'settings'"
        v-model="settings"
        v-model:language-choice="languageChoice"
        :is-fullscreen="isFullscreen"
        :scope="hasOwnSettings === undefined ? null : { gameName: story.project.name, isOwn: hasOwnSettings }"
        @scope="isOwn => emit('ownSettings', isOwn)"
        @close="openPanel = 'none'"
        @toggle-fullscreen="toggleFullscreen"
      />
      <SaveLoadPanel
        v-if="openPanel === 'save' || openPanel === 'load'"
        :mode="openPanel"
        :slots="slotSummaries"
        :file="saveFile"
        :shows-keys="settings.showKeys"
        @close="openPanel = 'none'"
        @pick="pickSlot"
      />
      <Transition name="notice">
        <div
          v-if="notice !== null"
          class="notice"
          role="status"
        >{{ notice }}</div>
      </Transition>
      <Transition name="title-card">
        <div
          v-if="titleCard !== null"
          :key="titleCard.chapterId"
          class="title-card"
          aria-live="polite"
        >
          <p
            class="title-card-text"
            :class="reservedStyleClasses(RESERVED_STYLE_NAMES.chapterTitle)"
          >{{ titleCard.title }}</p>
        </div>
      </Transition>
      <div
        v-if="snapshot.step.type === 'end' || errorMessage !== null"
        class="end-screen"
        @click.stop
      >
        <p
          :class="errorMessage === null ? ['ending-name', ...reservedStyleClasses(RESERVED_STYLE_NAMES.ending)] : []"
        >{{ errorMessage ?? endingName ?? endWords }}</p>
        <p
          v-if="errorMessage === null && story.project.endings.length > 0"
          class="endings-count"
        >
          {{ storyText.endingsReached(endingsReached, endingsCounted) }}
        </p>
        <p
          v-if="isConfirmingNewGame"
          id="end-confirm"
          class="end-confirm"
        >{{ text.confirmNewGame(isToBeContinued) }}</p>
        <div
          v-if="isConfirmingNewGame"
          class="end-actions"
        >
          <button
            class="end-button danger"
            @click="startNewGame"
          >{{ text.newGame }}</button>
          <button
            ref="cancelNewGameButton"
            class="end-button"
            aria-describedby="end-confirm"
            @click="cancelNewGame"
          >{{ text.cancel }}</button>
        </div>
        <div
          v-else
          class="end-actions"
        >
          <!-- First in order: one Tab from the end screen reaches it. It is never focused at once, so
               that the keys reading the last page cannot start the game again. -->
          <button
            v-if="errorMessage === null"
            ref="newGameButton"
            class="end-button"
            @click="startNewGame"
          >{{ text.newGame }}</button>
          <button
            v-if="canGoBackNow"
            class="end-button"
            @click="goBack"
          >{{ text.back }}</button>
          <button
            v-if="isMapOffered && errorMessage === null"
            class="end-button"
            @click="openMap"
          >{{ text.map }}</button>
          <button
            class="end-button"
            @click="leave"
          >← {{ leaveLabel }}</button>
        </div>
      </div>
    </div>
    <button
      class="leave-button"
      :aria-label="leaveLabel"
      @click="leave"
    >← <span class="leave-label">{{ leaveLabel }} <kbd v-if="settings.showKeys">{{ escapeKey }}</kbd></span></button>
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

/* Under full-screen text, the menu goes to the bottom edge. */
.quick-menu.low {
  bottom: 48px;
}

.scene,
.cover,
.flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/*
 * The whole stage, drawn back to its size within the interface's smaller one. Its own layer: the
 * depth of characters orders them among themselves, never above the text or the menu.
 */
.scene {
  isolation: isolate;
  transform-origin: 0 0;
}

.cover {
  transition-property: opacity, background;
  transition-timing-function: ease-in-out;
}

.flash {
  opacity: 0;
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

.screen input {
  user-select: text;
  -webkit-user-select: text;
}

/* Above the box and the speaker's name plate, wherever it stands. ☰ goes at the end of its last row. */
.quick-menu {
  position: absolute;
  right: var(--menu-right);
  bottom: 310px;
  display: flex;
  align-items: flex-end;
  max-width: calc(100% - var(--menu-right));
  gap: 16px;
}

.menu-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  min-width: 0;
  gap: 16px;
}

.fold-button {
  flex: none;
}

.quick-button {
  padding: 8px 20px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 8px;
  background: rgb(8 10 16 / 0.85);
  font: 24px/1.2 system-ui, sans-serif;
  color: #9eeaff;
  cursor: pointer;
}

.quick-button:hover:not(:disabled),
.quick-button:focus-visible,
.ask-button:hover,
.ask-button:focus-visible {
  outline: none;
  border-color: #9eeaff;
  background: #0e2a36;
}

.quick-button.active {
  border-color: #9eeaff;
  background: #0e2a36;
}

/* While auto or skipping moves the story, ☰ glows, folded or not. */
.fold-button.lit {
  border-color: #9eeaff;
  background: #0e2a36;
  color: #e6fbff;
  box-shadow: 0 0 20px rgb(0 200 255 / 0.8);
}

.quick-button:disabled {
  opacity: 0.35;
  cursor: default;
}

.notice {
  position: absolute;
  top: 40px;
  left: 50%;
  transform: translateX(-50%);
  padding: 16px 32px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 10px;
  background: rgb(8 10 16 / 0.9);
  font: 28px/1.3 system-ui, sans-serif;
  color: #e6e9ef;
  pointer-events: none;
}

.notice-enter-active,
.notice-leave-active {
  transition: opacity 0.3s ease;
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
}

.end-screen {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 40px;
  background: rgb(0 0 0 / 0.7);
  font: 56px/1.3 Georgia, serif;
  color: #f2f4f8;
  cursor: default;
}

.end-screen p {
  margin: 0;
}

/*
 * A chapter's title over the stage, before its text. The style `chapter title` and the game's CSS
 * give it its looks.
 */
/* The default looks sit on the card and are inherited: a style's class on the title itself wins over them. */
/* The player's accessibility settings, over the game's own styles. */
.readable-font :deep(.textbox .text),
.readable-font :deep(.textbox .text span),
.readable-font :deep(.full-text),
.readable-font :deep(.full-text .paragraph-text span),
.readable-font :deep(.option),
.readable-font :deep(.gauge) {
  font-family: Verdana, 'DejaVu Sans', 'Bitstream Vera Sans', sans-serif !important;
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

.ask {
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  display: grid;
  justify-items: center;
  gap: 24px;
  padding: 40px 72px;
  border: 2px solid rgb(120 220 255 / 0.4);
  border-radius: 20px;
  background: rgb(8 10 16 / 0.9);
  font-size: calc(38px * var(--text-scale, 1));
}

.ask-label {
  font: 600 1em/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.ask-bounds,
.ask-note {
  font: 0.6em/1.3 system-ui, sans-serif;
  color: #a3acbb;
}

.ask-note.refused {
  color: #ffb4a8;
}

.ask-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.ask-input {
  width: 14em;
  padding: 12px 20px;
  border: 2px solid rgb(120 220 255 / 0.5);
  border-radius: 10px;
  background: #05070c;
  font: 1em/1.3 Georgia, serif;
  color: #f2f4f8;
  text-align: center;
}

/* Focused, the field glows as a chosen option does, rather than taking the browser's square ring. */
.ask-input:focus,
.ask-input:focus-visible {
  outline: none;
  border-color: #9eeaff;
  box-shadow: 0 0 24px rgb(0 200 255 / 0.25);
}

.ask-button {
  padding: 10px 40px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  font: 0.7em/1.2 system-ui, sans-serif;
  color: #9eeaff;
  cursor: pointer;
}

.announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.video-screen {
  position: absolute;
  inset: 0;
  background: #000;
}

.video-screen video {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.video-screen video::cue {
  font-size: calc(40px * var(--text-scale, 1));
  background: rgb(0 0 0 / 0.75);
}

.title-card {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 0.55);
  font: 72px/1.25 Georgia, serif;
  letter-spacing: 0.04em;
  color: #f2f4f8;
  text-shadow: 0 4px 24px rgb(0 0 0 / 0.6);
  pointer-events: none;
}

.title-card-text {
  max-width: 80%;
  margin: 0;
  text-align: center;
}

.title-card-enter-active,
.title-card-leave-active {
  transition: opacity 0.6s ease;
}

.title-card-enter-from,
.title-card-leave-to {
  opacity: 0;
}

.end-confirm {
  max-width: min(1200px, 90%);
  font: 32px/1.4 system-ui, sans-serif;
  text-align: center;
}

.endings-count {
  font: 28px/1.3 system-ui, sans-serif;
  color: #a3acbb;
}

.end-actions {
  display: flex;
  gap: 24px;
}

.end-button,
.leave-button {
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  color: #9eeaff;
  cursor: pointer;
}

.end-button {
  padding: 16px 40px;
  font: 32px/1.2 system-ui, sans-serif;
}

/* Confirming a new game replaces the autosave: the button says so in a warning red. */
.end-button.danger {
  border-color: rgb(255 140 120 / 0.6);
  background: #361512;
  color: #ffb4a8;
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

kbd {
  margin-left: 6px;
  padding: 0 0.35em;
  border: 1px solid currentColor;
  border-radius: 4px;
  font: inherit;
  font-size: 0.75em;
  vertical-align: 0.1em;
  opacity: 0.7;
}
</style>
