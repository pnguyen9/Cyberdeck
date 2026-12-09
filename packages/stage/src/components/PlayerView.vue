<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, provide, ref, shallowRef, useTemplateRef, watch } from 'vue'
import {
  actionForKey,
  actionForMouseButton,
  actionForWheel,
  describeInput,
  firstKeyOf,
  isPlainKeyPress,
  MOUSE_BUTTON,
  type PlayerAction,
} from '../input/bindings'
import { actionForSwipe } from '../input/touchGestures'
import { createTouchTracker } from '../input/touchTracker'
import { useLocale, useMessages, type LanguageChoice } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'
import { storyLocale, storyMessages } from '../i18n/storyMessages'
import { defaultPlayerSettings, drawnTextScale, type PlayerSettings } from '../settings/playerSettings'
import {
  createStageCatalog,
  emptyProgress,
  recordChoiceReached,
  recordOptionPicked,
  recordEndReached,
  minutesAway,
  recordPlaying,
  countedEndingCount,
  isMissingChapters,
  recordIllustrationSeen,
  hasJournal,
  recordLasting,
  recordMemories,
  recordPageRead,
  checkAuthorCss,
  normalizeName,
  RESERVED_STYLE_NAMES,
  safeFileName,
  stateFromSave,
  styleClassName,
  StoryRuntime,
  toSave,
  withLasting,
  splitAtFirstWait,
  makesMapPoints,
  stageLockOf,
  stagesAhead,
  waitMillisecondsOf,
  EFFECT_DEFAULTS,
  MAXIMUM_ASKED_NAME_LENGTH,
  readTypedNumber,
  shownAmount,
  type Cue,
  type PendingOption,
  type PlayableStory,
  type PlayerSnapshot,
  type PlayerStep,
  type ProgressData,
  type RestoreOutcome,
  type SaveData,
  type StageCommand,
  type StageState,
  type StoredPage,
  type HeldChange,
} from '@cyberdeck/core'
import { AUTOSAVE_SLOT, MANUAL_SLOTS, type SaveStore } from '../saveStore'
import { stagePicture } from '../stagePicture'
import { STAGE_HEIGHT, STAGE_WIDTH, TEXTBOX_PADDING, textboxWidth } from '../textboxLayout'
import BacklogPanel, { type BacklogLine } from './BacklogPanel.vue'
import JournalPanel from './JournalPanel.vue'
import ChoiceMenu from './ChoiceMenu.vue'
import GridMenu, { gridTileSize } from './GridMenu.vue'
import SaveLoadPanel, { type SlotSummary } from './SaveLoadPanel.vue'
import SettingsPanel from './SettingsPanel.vue'
import StatePanel from './StatePanel.vue'
import MusicPlayer from './MusicPlayer.vue'
import StageView from './StageView.vue'
import { useFullscreen, useStageScale } from './stageWindow'
import TextBox from './TextBox.vue'
import { LESS_MOTION, useSystemLessMotion, wantsLessMotion } from '../settings/lessMotion'
import FullScreenText from './FullScreenText.vue'
import GaugePanel from './GaugePanel.vue'
import { GAUGE_INSET, type GaugeStackSizes } from './gaugeLayout'
import { preparePicture } from './animatedPictures'
import { spriteFeet } from './spriteFeet'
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
  /** Whether the settings are this game's own rather than the profile's; left out, the choice is not offered. */
  hasOwnSettings?: boolean
}>()
/** `newGame`: the end screen asks for the game again from its start, as the library's *New game* starts it. */
const emit = defineEmits<{ leave: []; map: []; newGame: []; ownSettings: [isOwn: boolean] }>()
/** The player's choices: text speed, volumes, inputs. The application keeps them. */
const settings = defineModel<PlayerSettings>('settings', { default: defaultPlayerSettings })
/** The application's language, which the Settings panel offers when the application gives it. */
const languageChoice = defineModel<LanguageChoice>('languageChoice')

const locale = useLocale()
const text = useMessages(playerMessages)
/** The end screen speaks the game's language, whoever plays it. */
const storyText = computed(() => storyMessages[storyLocale(props.story.project)])
const escapeKey = computed(() => describeInput({ type: 'key', code: 'Escape' }, locale.value))
/** The key a menu's button shows beside its name, when the player asks for them (`showKeys`); empty for none. */
function menuKey(action: PlayerAction): string {
  const key = settings.value.showKeys ? firstKeyOf(settings.value.bindings, action) : undefined
  return key === undefined ? '' : describeInput(key, locale.value)
}

/** While skipping, each page already read stays this long. */
const SKIP_INTERVAL_MILLISECONDS = 70
/** A worn mouse sends two clicks a few milliseconds apart; a deliberate second click takes longer. */
const MINIMUM_CLICK_INTERVAL_MILLISECONDS = 150
/** Wheels and trackpads send bursts of events: one step at most per interval. */
const MINIMUM_WHEEL_INTERVAL_MILLISECONDS = 250

const bindings = computed(() => settings.value.bindings)

const runtime = new StoryRuntime(props.story)
const catalog = createStageCatalog(props.story)
const snapshot = shallowRef<PlayerSnapshot>(runtime.snapshot)

/**
 * The stage under the cover: while a fade out darkens the screen, the stage as it was, so that what the
 * story changes after `[fade out]`, a background, a tint, characters, appears only once the screen is covered.
 */
const stageBeforeCover = shallowRef<StageState | null>(null)
let coverTimer: ReturnType<typeof setTimeout> | undefined
watch(() => snapshot.value.stage, (stage, before) => {
  if (stage.cover === null) {
    clearTimeout(coverTimer)
    stageBeforeCover.value = null
  } else if (before.cover === null && stage.coverFadeMs > 0) {
    clearTimeout(coverTimer)
    stageBeforeCover.value = before
    coverTimer = setTimeout(() => { stageBeforeCover.value = null }, stage.coverFadeMs)
  }
})
const drawnStage = computed(() => stageBeforeCover.value ?? snapshot.value.stage)
const canGoBack = ref(false)
/**
 * In a part played as a game, `[game mode]`, or forward only, `[no going back]`, the player cannot go
 * back, save or load; a lock `until an ending` lifts once they have reached an ending of the game.
 * The reason the player is told, null while nothing is locked.
 */
const lockedNote = computed((): string | null => {
  const stage = snapshot.value.stage
  const lock = props.ignoresLocks ? null : stageLockOf(stage, progress.value.endingIds.length > 0)
  return lock === null ? null
    : lock === 'gameMode' ? text.value.gameModeLocked
    : text.value.storyLocked(stage.noGoingBack === 'untilEnding')
})
const isGameLocked = computed(() => lockedNote.value !== null)
const canGoBackNow = computed(() => canGoBack.value && !isGameLocked.value)
const errorMessage = ref<string | null>(null)
const openPanel = ref<'none' | 'log' | 'journal' | 'save' | 'load' | 'settings'>('none')
/** The text box and the menu hidden, to look at the picture; any input shows them again. */
const isTextHidden = ref(false)
/** The video over the whole screen, and its captions: the text waits until it ends, or the player passes it. */
const playingVideo = ref<{ url: string; captionsUrl: string | null } | null>(null)
const videoElement = useTemplateRef<HTMLVideoElement>('video')
/** Counters shown as bars, as they stand now; the snapshot changes whenever one of them may. */
const gauges = computed(() => snapshot.value.stage.gauges.length === 0 ? [] : runtime.gaugesShown())
/** The text, choices and menu: hidden by the player, and under a panel or the end screen, which have their own buttons. */
const isHudShown = computed(() =>
  !isTextHidden.value
    && openPanel.value === 'none'
    && snapshot.value.step.type !== 'end'
    && errorMessage.value === null
    && titleCard.value === null
    && playingVideo.value === null,
)
const notice = ref<string | null>(null)
let noticeTimer: ReturnType<typeof setTimeout> | undefined
const NOTICE_MILLISECONDS = 3500
const visibleLength = ref(0)
let typingTimer: ReturnType<typeof setTimeout> | undefined
let lastClickTime = Number.NEGATIVE_INFINITY
/** When the player mounted, on the clock of `Event.timeStamp`. */
let mountedAt = Number.POSITIVE_INFINITY
/** What this profile has seen of the game over every playthrough; loaded before the game starts. */
const progress = shallowRef<ProgressData>(emptyProgress(props.story))
/** The choice shown last, and the option picked there until we know where it leads. */
let currentPointKey: string | null = null
let pendingOption: PendingOption | null = null
/** How many options the playthrough had picked with the one waiting: going back to before it undoes it. */
let pendingChoiceCount = 0

/**
 * Going back keeps the option waiting to learn where it leads, unless it went back to its choice or
 * before: a page stepped back to after the pick still leads to the next choice.
 */
function forgetPendingIfUndone() {
  const choices = runtime.snapshot.choices
  if (
    pendingOption !== null
    && (choices.length < pendingChoiceCount || choices[pendingChoiceCount - 1]?.optionId !== pendingOption.optionId)
  ) {
    pendingOption = null
  }
}
/** Whether the page shown had been read before: skipping passes only those. */
let pageWasRead = false
const isSkipping = ref(false)
let skipTimer: ReturnType<typeof setTimeout> | undefined
let lastWheelTime = Number.NEGATIVE_INFINITY

const page = computed(() => snapshot.value.step.type === 'page' ? snapshot.value.step.page : null)
const choice = computed(() => snapshot.value.step.type === 'choice' ? snapshot.value.step.choice : null)
/** A grid of picture buttons, with what its list holds at each place. */
const grid = computed(() => snapshot.value.step.type === 'grid' ? snapshot.value.step : null)
/** The name the player is asked for, with what stands in for it. */
const asked = computed(() => {
  const step = snapshot.value.step
  return step.type === 'ask' ? props.story.project.askedNames.find(candidate => candidate.id === step.ask.askedNameId) ?? null : null
})
const typedName = ref('')
const askInput = useTemplateRef<HTMLInputElement>('askInput')
watch(askInput, input => input?.focus())

/** The number the player is asked for: its counter, its bounds and the number proposed, as players read them. */
const askedNumber = computed(() => {
  const step = snapshot.value.step
  if (step.type !== 'askNumber') {
    return null
  }
  const counter: { name: string; decimals?: number } =
    props.story.project.counters.find(candidate => candidate.id === step.ask.counterId) ?? { name: '?' }
  const shown = (units: number) => shownAmount(units, counter, props.story.project.locale)
  return {
    step,
    counter,
    minimum: step.minimum === null ? null : shown(step.minimum),
    maximum: step.maximum === null ? null : shown(step.maximum),
    proposed: shown(step.proposed),
    shown,
  }
})
const typedNumber = ref('')
const numberInput = useTemplateRef<HTMLInputElement>('numberInput')
watch(numberInput, input => input?.focus())
/** What the field makes of what is typed, as it is typed: nothing yet takes the number proposed. */
const typedNumberReading = computed(() => {
  const asked = askedNumber.value
  return asked === null ? null : readTypedNumber(typedNumber.value, asked.counter, asked.step.minimum, asked.step.maximum)
})
/** Under the field: the number understood, written as the game writes it, or why it cannot be taken. */
const typedNumberNote = computed(() => {
  const asked = askedNumber.value
  const reading = typedNumberReading.value
  if (asked === null || reading === null) {
    return ''
  }
  if ('units' in reading) {
    return text.value.numberUnderstood(asked.shown(reading.units))
  }
  switch (reading.problem) {
    case 'empty':
      return text.value.numberProposed(asked.proposed)
    case 'notANumber':
      return text.value.numberDigitsOnly
    case 'tooPrecise':
      return text.value.numberDecimals(asked.counter.decimals ?? 0)
    case 'belowMinimum':
      return text.value.numberAtLeast(asked.minimum ?? '')
    case 'aboveMaximum':
      return text.value.numberAtMost(asked.maximum ?? '')
  }
})
const isTypedNumberTaken = computed(() =>
  typedNumberReading.value !== null && ('units' in typedNumberReading.value || typedNumberReading.value.problem === 'empty'),
)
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
 * The game's fonts, which its CSS names: read as bytes and given to the page, nothing loaded from
 * elsewhere; taken away with the story. A font that cannot be read leaves its text in another font.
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
/** In full-screen text, the pages of the screen, up to the one shown; null in a text box. */
const screenful = shallowRef<StoredPage[]>([])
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
const isTypingComplete = computed(() => page.value !== null && visibleLength.value >= page.value.text.length)
/** Where the speaker stands, for the name plate to sit above; null when not on stage. */
const speakerX = computed(() => snapshot.value.stage.characters.find(onStage => onStage.characterId === page.value?.speakerId)?.x ?? null)
const speakerName = computed(() => page.value?.speakerId == null ? null : characterName(page.value.speakerId))
const musicUrl = computed(() => snapshot.value.stage.musicId === null ? null : catalog.musicUrl(snapshot.value.stage.musicId))
/**
 * What screen readers announce: each page whole as it appears, rather than letter by letter as it is
 * typed; the options of a choice; the name asked for; the end. Nothing while a video plays.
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
 * What an end without an ending says: the end, or, in a game missing chapters, that the story goes
 * on, in the words the story last gave with `[to be continued: …]`, or by default.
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

/**
 * A new game always asks first: it replaces the autosave, where the player may want to come back to
 * this end (or, the story to be continued, where its next chapters take it on).
 */
const isConfirmingNewGame = ref(false)
const isToBeContinued = computed(() => {
  const step = snapshot.value.step
  return step.type === 'end' && step.endingId === null && missingChapters.value
})
/** A second click while the first waits for the writing starts no second game. */
let isStartingNewGame = false
const newGameButton = useTemplateRef<HTMLButtonElement>('newGameButton')
const cancelNewGameButton = useTemplateRef<HTMLButtonElement>('cancelNewGameButton')

/** Cancelled, the question goes and the focus is back on the New game button that asked it. */
async function cancelNewGame() {
  isConfirmingNewGame.value = false
  await nextTick()
  newGameButton.value?.focus()
}
watch(() => snapshot.value.step, () => { isConfirmingNewGame.value = false })

/**
 * Once what the profile keeps is written, and the last autosave, the application starts the game
 * again, with no save, as from the library: its lasting values carry over as they always do.
 */
async function startNewGame() {
  if (!isConfirmingNewGame.value) {
    isConfirmingNewGame.value = true
    // The question takes the focus on Cancel, which reads it out: the key that asked cannot also answer.
    await nextTick()
    cancelNewGameButton.value?.focus()
    return
  }
  if (isStartingNewGame) {
    return
  }
  isStartingNewGame = true
  isConfirmingNewGame.value = false
  await Promise.all([progressWriting, autosaving])
  if (!isLeaving) {
    emit('newGame')
  }
}

/** The map, once a choice was reached; for an author testing the story, from the start, every path shown. */
const isMapOffered = computed(() => props.canOpenMap && (progress.value.points.length > 0 || props.canInspect))
/** The title of a chapter just started, over the stage before its text: each time one starts, if the game shows them. */
const titleCard = ref<{ chapterId: string; title: string } | null>(null)
let titleCardTimer: ReturnType<typeof setTimeout> | undefined
const TITLE_CARD_MILLISECONDS = 2800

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

/** Plays forward, then shows the title of a chapter just started; its text starts typing once the title is gone. */
function playForward(action: () => void) {
  const chapterBefore = runtime.currentChapter
  act(action)
  const chapter = runtime.currentChapter
  if (
    props.story.project.chapterTitleCards
    && chapter !== null
    && chapter !== chapterBefore
    && chapter.title !== null
    && !isSkipping.value
  ) {
    titleCard.value = { chapterId: chapter.id, title: chapter.title }
    clearTimeout(titleCardTimer)
    titleCardTimer = setTimeout(dismissTitleCard, TITLE_CARD_MILLISECONDS)
    return
  }
  startTyping()
}

/** Going back or loading leaves the chapter's start behind: its title goes, and nothing waits for it. */
function forgetTitleCard() {
  clearTimeout(titleCardTimer)
  titleCard.value = null
}

function dismissTitleCard() {
  clearTimeout(titleCardTimer)
  if (titleCard.value !== null) {
    titleCard.value = null
    startTyping()
  }
}

const endingsReached = computed(() => props.story.project.endings.filter(ending => progress.value.endingIds.includes(ending.id)).length)
/** The endings players are told of: those of chapters the game keeps quiet about only once reached. */
const endingsCounted = computed(() =>
  countedEndingCount(props.story.project.endings, props.story.uncountedEndingIds, progress.value.endingIds),
)

/**
 * Runs a runtime action and shows its new state; a story that loops becomes an error message,
 * not a frozen page. Reaching a new page or choice autosaves.
 */
/** Sound effects playing, stopped when the player is closed. Skipping passes them by. */
const playingSounds = new Set<HTMLAudioElement>()
/** The line being spoken: one at a time, stopped as the player moves on. */
let voice: HTMLAudioElement | null = null
/** A line reached with a video, spoken once the video is over. */
let voiceAfterVideo: string | null = null
/** Whether the line of the page is being spoken, or was heard to its end: auto mode waits for it. */
const isVoicePlaying = ref(false)
const wasVoiceHeard = ref(false)

/**
 * Auto mode: pages move on by themselves. A page with a voice waits for its line, then a moment;
 * another waits a reading time from its length, once it is whole, so that text shown at once gets the
 * same time. Videos, title cards, panels, hidden text and whatever the player answers (a choice, a
 * name asked, a grid) hold it, and it goes on once answered. The end stops it, as any input of the
 * player's other than its own does on a page. Going back and loading answer nothing: they stop it anywhere.
 */
const isAuto = ref(false)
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
let autoTimer: ReturnType<typeof setTimeout> | undefined
const AUTO_PAUSE_AFTER_VOICE_MILLISECONDS = 700
const AUTO_PAUSE_MILLISECONDS = 1000

/** On a page, any input of the player's other than Auto takes over from auto mode; answering a question keeps it. */
function takeOverFromAuto() {
  if (snapshot.value.step.type === 'page') {
    isAuto.value = false
  }
}

/** A button of the menu pressed, other than Auto itself, takes over from auto mode. */
function fromMenu(action: () => void) {
  takeOverFromAuto()
  foldOnceUsed()
  action()
}

/** The Auto button, which does not take over from auto mode as the others do; shown when needed, the menu folds after it as after them. */
function autoFromMenu() {
  foldOnceUsed()
  toggleAuto()
}

/** Unfolded by ☰ for one use, when the menu's buttons are shown when needed. */
const isMenuUnfoldedOnce = ref(false)
/** Only ☰ shows of the menu, its buttons folded away; their keys still work. */
const isMenuFolded = computed(() => {
  switch (settings.value.menuButtons) {
    case 'always':
      return false
    case 'byHand':
      return settings.value.menuFolded
    case 'whenNeeded':
      return !isMenuUnfoldedOnce.value
  }
})
const foldButton = useTemplateRef<HTMLButtonElement>('foldButton')

function toggleMenu() {
  if (settings.value.menuButtons === 'byHand') {
    settings.value = { ...settings.value, menuFolded: !settings.value.menuFolded }
  } else if (settings.value.menuButtons === 'whenNeeded') {
    isMenuUnfoldedOnce.value = !isMenuUnfoldedOnce.value
  }
}

function foldOnceUsed() {
  isMenuUnfoldedOnce.value = false
}

/** The step auto mode or skipping last moved the story to by itself. */
let stepReachedByItself: PlayerStep | null = null

/** Auto mode and skipping move the story on by themselves: the menu stays as the player left it. */
function moveOnByItself() {
  const stepBefore = snapshot.value.step
  playForward(() => runtime.next())
  stepReachedByItself = snapshot.value.step === stepBefore ? stepReachedByItself : snapshot.value.step
}

// Moving on folds again the buttons shown when needed, unless auto mode or skipping moved the story.
watch(() => snapshot.value.step, step => {
  if (step !== stepReachedByItself) {
    foldOnceUsed()
  }
})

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
const foldButtonLabel = computed(() => text.value.menuButton(isAuto.value ? 'auto' : isSkipping.value ? 'skip' : null))

function toggleAuto() {
  isAuto.value = !isAuto.value
  if (isAuto.value) {
    isSkipping.value = false
    clearTimeout(skipTimer)
  }
}
const sceneElement = useTemplateRef<HTMLElement>('scene')
const flashElement = useTemplateRef<HTMLElement>('flash')
const systemLessMotion = useSystemLessMotion()
const lessMotion = computed(() => wantsLessMotion(settings.value.motion, systemLessMotion.value))
provide(LESS_MOTION, lessMotion)
/** With less motion, a flash is this bright at most, and fades over this long at least. */
const SOFT_FLASH = { opacity: 0.35, minimumMs: 600 }
const FLASH_COLORS = { white: '#fff', red: '#e11d48', black: '#000' } as const
const SHAKE_DISTANCES = { light: 12, strong: 32 } as const

/** Effects played once as the story reaches them: sounds, voices, videos, shakes, flashes. */
function playCues(cues: readonly Cue[]) {
  if (isSkipping.value) {
    return
  }
  for (const cue of cues) {
    switch (cue.type) {
      case 'sound':
        playSound(cue.soundId)
        break
      case 'voice':
        if (playingVideo.value === null) {
          playVoice(cue.soundId)
        } else {
          voiceAfterVideo = cue.soundId
        }
        break
      case 'video':
        playVideo(cue.videoId)
        break
      case 'shake': {
        if (lessMotion.value) {
          break
        }
        const distance = SHAKE_DISTANCES[cue.strength]
        // Ever smaller jolts, side to side and a little up and down.
        const keyframes = Array.from({ length: 9 }, (_, index) => {
          const fading = 1 - index / 8
          const side = index % 2 === 0 ? 1 : -1
          return {
            transform:
              index === 8 ? 'none' : `translate(${String(side * distance * fading)}px, ${String(-side * distance * 0.4 * fading)}px)`,
          }
        })
        sceneElement.value?.animate(keyframes, { duration: cue.durationMs ?? EFFECT_DEFAULTS.shakeMs, easing: 'linear' })
        break
      }
      case 'flash': {
        const durationMs = cue.durationMs ?? EFFECT_DEFAULTS.flashMs
        flashElement.value?.animate(
          [
            { opacity: lessMotion.value ? SOFT_FLASH.opacity : 1, background: FLASH_COLORS[cue.color] },
            { opacity: 0, background: FLASH_COLORS[cue.color] },
          ],
          { duration: lessMotion.value ? Math.max(durationMs, SOFT_FLASH.minimumMs) : durationMs, easing: 'ease-out' },
        )
        break
      }
    }
  }
}

function playSound(soundId: string) {
  const url = catalog.soundUrl(soundId)
  if (url === null) {
    return
  }
  const sound = new Audio(url)
  sound.volume = settings.value.soundVolume
  playingSounds.add(sound)
  sound.addEventListener('ended', () => playingSounds.delete(sound))
  // Browsers refuse to play before the page received a click or a key.
  sound.play().catch(() => playingSounds.delete(sound))
}

function playVoice(soundId: string) {
  stopVoice()
  const url = catalog.soundUrl(soundId)
  if (url === null) {
    return
  }
  const line = new Audio(url)
  line.volume = settings.value.voiceVolume
  voice = line
  isVoicePlaying.value = true
  line.addEventListener('ended', () => {
    if (voice === line) {
      isVoicePlaying.value = false
      wasVoiceHeard.value = true
    }
  })
  line.play().catch(() => {
    isVoicePlaying.value = false
  })
}

/** The page or options being read aloud, if any. */
let reading: SpeechSynthesisUtterance | null = null

function stopVoice() {
  voice?.pause()
  voice = null
  voiceAfterVideo = null
  isVoicePlaying.value = false
  wasVoiceHeard.value = false
  reading = null
  if (typeof speechSynthesis !== 'undefined') {
    speechSynthesis.cancel()
  }
}

/**
 * Reads the page or the options aloud, in the language of the story, when the player asked for it;
 * a page with a voice of its own is heard, not read.
 */
function readAloud() {
  if (
    !settings.value.readAloud
    || typeof speechSynthesis === 'undefined'
    || isSkipping.value
    || voice !== null
    || voiceAfterVideo !== null
    || playingVideo.value !== null
  ) {
    return
  }
  const step = runtime.snapshot.step
  const parts = step.type === 'page' ? [speakerName.value ?? '', step.page.text]
    : step.type === 'choice' ? step.choice.options.map(option => option.text)
      : step.type === 'ask' ? [asked.value?.name ?? '']
        : step.type === 'askNumber' ? [askedNumber.value?.counter.name ?? ''] : []
  const spoken = parts.filter(part => part !== '').join('. ')
  if (spoken !== '') {
    const utterance = new SpeechSynthesisUtterance(spoken)
    utterance.lang = props.story.project.locale
    // Auto mode waits for the page read aloud as for a voice.
    reading = utterance
    isVoicePlaying.value = true
    const finish = () => {
      if (reading === utterance) {
        reading = null
        isVoicePlaying.value = false
        wasVoiceHeard.value = true
      }
    }
    utterance.addEventListener('end', finish)
    utterance.addEventListener('error', finish)
    speechSynthesis.speak(utterance)
  }
}

/** Coming back to a page, by going back or loading, its line is heard again; its other effects are not. */
function replayVoice() {
  const shown = page.value
  const line = shown === null ? undefined : [...shown.commandsBefore, ...shown.inlineCommands].find(command => command.type === 'voice')
  if (line?.type === 'voice' && !isSkipping.value) {
    playVoice(line.soundId)
  }
}

function playVideo(videoId: string) {
  const url = catalog.videoUrl(videoId)
  if (url === null) {
    return
  }
  clearTimeout(typingTimer)
  playingVideo.value = { url, captionsUrl: catalog.captionsUrl(videoId) }
}

/** Starts the video once shown; a browser that refuses to play sound before a click plays it muted rather than not at all. */
watch(videoElement, element => {
  if (element !== null) {
    element.volume = settings.value.musicVolume
    element.play().catch(() => {
      element.muted = true
      return element.play()
    }).catch(endVideo)
  }
})

/** The video ended or was passed: the text it held back goes on. */
function endVideo() {
  if (playingVideo.value === null) {
    return
  }
  playingVideo.value = null
  if (voiceAfterVideo !== null) {
    playVoice(voiceAfterVideo)
  } else {
    readAloud()
  }
  if (page.value !== null && !isTypingComplete.value) {
    if (visibleLength.value === 0) {
      startTyping()
    } else {
      typeNextCharacter()
    }
  }
}

watch([isAuto, () => snapshot.value.step, isTypingComplete, isVoicePlaying, playingVideo, openPanel, titleCard, isTextHidden], () => {
  clearTimeout(autoTimer)
  if (!isAuto.value) {
    return
  }
  const step = snapshot.value.step
  if (step.type === 'end') {
    isAuto.value = false
    return
  }
  if (step.type !== 'page') {
    return
  }
  if (
    !isTypingComplete.value
    || isVoicePlaying.value
    || playingVideo.value !== null
    || openPanel.value !== 'none'
    || titleCard.value !== null
    || isTextHidden.value
  ) {
    return
  }
  const readingMilliseconds = Array.from(step.page.text).length / settings.value.autoSpeed * 1000
  autoTimer = setTimeout(() => {
    if (isAuto.value && snapshot.value.step === step) {
      moveOnByItself()
    }
  }, wasVoiceHeard.value ? AUTO_PAUSE_AFTER_VOICE_MILLISECONDS : AUTO_PAUSE_MILLISECONDS + readingMilliseconds)
})

function act(action: () => void) {
  const stepBefore = runtime.snapshot.step
  try {
    action()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error)
  }
  snapshot.value = runtime.snapshot
  screenful.value = runtime.screenfulPages()
  canGoBack.value = runtime.canGoBack
  if (runtime.snapshot.step !== stepBefore) {
    stopVoice()
    playingVideo.value = null
  }
  playCues(runtime.takeCues())
  if (runtime.snapshot.step !== stepBefore) {
    readAloud()
    recordProgress()
    preparePicturesAhead()
  }
  if (runtime.snapshot.step !== stepBefore && runtime.snapshot.step.type !== 'end') {
    autosave()
  }
}

let preparingTimer: ReturnType<typeof setTimeout> | undefined
/**
 * How many stops ahead the pictures are readied. It is halved whenever looking ahead takes longer
 * than a frame, and drops to none for a story too heavy to look into.
 */
let stopsAhead = 12
const LOOKING_AHEAD_MS = 16
/**
 * The pictures of the next stops, readied while this one is read: each is drawn the moment it is
 * needed, instead of after a blink the first time. Looked for once the stop is on screen.
 */
function preparePicturesAhead() {
  clearTimeout(preparingTimer)
  if (runtime.snapshot.step.type === 'end' || stopsAhead === 0) {
    return
  }
  preparingTimer = setTimeout(() => {
    const started = performance.now()
    let stages: StageState[]
    try {
      stages = [
        runtime.snapshot.stage,
        ...stagesAhead(props.story, runtime.exportState(), { memoryIds: runtime.memoryIds, endingIds: runtime.endingIds }, stopsAhead),
      ]
    } catch {
      return
    }
    if (performance.now() - started > LOOKING_AHEAD_MS) {
      stopsAhead = Math.floor(stopsAhead / 2)
    }
    const urls = new Set(stages.flatMap(stage => [
      stage.backgroundId === null ? null : catalog.backgroundUrl(stage.backgroundId),
      stage.illustrationId === null ? null : catalog.illustrationUrl(stage.illustrationId),
      ...stage.characters.map(onStage => catalog.expressionUrl(onStage.characterId, onStage.expressionId)),
    ]))
    urls.forEach(url => {
      if (url !== null) {
        void preparePicture(url)
      }
    })
    // Full-body sprites' feet, for sizes near or far to change around them from their first showing.
    for (const onStage of stages.flatMap(stage => stage.characters)) {
      const url =
        catalog.framing(onStage.characterId) === 'upperBody' ? null : catalog.expressionUrl(onStage.characterId, onStage.expressionId)
      if (url !== null) {
        void spriteFeet(url)
      }
    }
  })
}

/**
 * What the profile keeps is written one change after the other, and a new game waits for the last:
 * it starts with the lasting values read back from there, the ending just reached included.
 */
let progressWriting: Promise<unknown> = Promise.resolve()
function writeProgress(recorded: ProgressData) {
  progressWriting = progressWriting
    .then(() => props.saveStore.writeProgress(props.story.project.id, recorded))
    .catch(() => false)
}

/** Keeps what the profile has reached, written when it changed. */
function keepProgress(recorded: ProgressData) {
  if (recorded !== progress.value) {
    progress.value = recorded
    writeProgress(recorded)
  }
}

/**
 * What `time away` counts from: when the player last decided something (a new game, an option, a
 * tile, an answer) or left the game, even after a long while on its end screen. Pages read are not
 * counted, so continuing a game to reread its last page and reach its end, then starting a new one,
 * still counts the time away since the visit before. Opening the map notes it, and so does hiding or
 * closing the window, as far as the browser lets the write finish: phones often close an app hidden
 * in the background without a word.
 */
function notePlayedNow() {
  keepProgress(recordPlaying(progress.value, new Date()))
}

function notePlayedWhenHidden() {
  if (document.visibilityState === 'hidden') {
    notePlayedNow()
  }
}

function openMap() {
  notePlayedNow()
  emit('map')
}

/** A decision of the player's, which plays forward from it. */
function decide(action: () => void) {
  notePlayedNow()
  playForward(action)
}

function leave() {
  notePlayedNow()
  emit('leave')
}

/** Notes the page read, the choice reached or the end, and where the option picked last led. */
function recordProgress() {
  const step = runtime.snapshot.step
  let recorded = progress.value
  if (step.type === 'page') {
    pageWasRead = recorded.readPageIds.includes(step.page.id)
    recorded = recordPageRead(recorded, step.page.id)
  } else if (step.type === 'choice' && !makesMapPoints(runtime.snapshot.stage)) {
    // A part played as a game makes no points: the map goes from the choice before it to the one after.
    currentPointKey = null
  } else if (step.type === 'choice') {
    const reached = recordChoiceReached(recorded, props.story, runtime.exportState(), pendingOption, new Date().toISOString())
    recorded = reached.progress
    currentPointKey = reached.pointKey
    pendingOption = null
  } else if (step.type === 'end') {
    // Chapters not installed are where the story goes on: running out of them is no end to show on the map.
    if (step.endingId !== null || !missingChapters.value) {
      recorded = recordEndReached(recorded, step.endingId, pendingOption)
    }
    pendingOption = null
  }
  recorded = recordMemories(recorded, runtime.memoryIds, runtime.forgottenMemoryIds)
  recorded = recordLasting(recorded, runtime.lastingValues)
  recorded = recordIllustrationSeen(recorded, runtime.snapshot.stage.illustrationId)
  keepProgress(recorded)
}

function showNotice(message: string) {
  clearTimeout(noticeTimer)
  notice.value = message
  noticeTimer = setTimeout(() => {
    notice.value = null
  }, NOTICE_MILLISECONDS)
}

/** `fromMapPoint`: a point of the map, where the lasting values stay as the profile keeps them now. */
function resume(save: SaveData, fromMapPoint = false) {
  isAuto.value = false
  forgetTitleCard()
  let outcome: RestoreOutcome = 'exact'
  pendingOption = save.arrivedBy ?? null
  const state = stateFromSave(props.story, save)
  pendingChoiceCount = state.choices.length
  act(() => {
    outcome = runtime.restoreState(
      fromMapPoint ? withLasting(props.story, state, progress.value.lasting ?? { decisions: {}, counters: {} }) : state,
    )
  })
  errorMessage.value = null
  startTyping()
  replayVoice()
  showNotice(text.value.restored[outcome])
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

const slotSummaries = ref<SlotSummary[]>([])
/** The playthrough as a file, offered while the Save panel is open: nothing moves in the meantime. */
const saveFile = shallowRef<{ url: string; name: string } | null>(null)

/**
 * The file's address is freed a while after the panel closes, never at once: clicking its link closes
 * the panel, and the browser starts the download only after the click, from that address.
 */
const SAVE_FILE_KEPT_MILLISECONDS = 60_000

function forgetSaveFile() {
  if (saveFile.value !== null) {
    const { url } = saveFile.value
    setTimeout(() => URL.revokeObjectURL(url), SAVE_FILE_KEPT_MILLISECONDS)
    saveFile.value = null
  }
}

watch(openPanel, panel => {
  if (panel !== 'save') {
    forgetSaveFile()
  }
})

/** The playthrough as it stands, with a picture of its stage for the list of saves to show. */
async function currentSave(now = new Date()): Promise<SaveData> {
  const made = toSave(props.story, runtime.exportState(), now.toISOString())
  // The option picked last travels with the save, so that resuming it links the choice it leads to.
  const save = pendingOption === null ? made : { ...made, arrivedBy: pendingOption }
  const picture = await stagePicture(runtime.snapshot.stage, catalog).catch(() => null)
  return picture === null ? save : { ...save, picture }
}

/**
 * Autosaves are written one after the other, in the order the pages came: a picture slow to draw
 * never lets an older autosave land over a newer one.
 */
let autosaving: Promise<void> = Promise.resolve()
function autosave() {
  const save = currentSave()
  autosaving = autosaving
    .then(() => save)
    .then(made => props.saveStore.write(props.story.project.id, AUTOSAVE_SLOT, made))
    .then(isWritten => {
      if (!isWritten) {
        showNotice(text.value.autosaveFailed)
      }
    })
    .catch(() => showNotice(text.value.autosaveFailed))
}

/** Set while the slots are read, so that a second press does not open the panel twice. */
let isOpeningSlots = false

async function openSlots(mode: 'save' | 'load') {
  if (isGameLocked.value) {
    showNotice(lockedNote.value ?? '')
    return
  }
  if (isOpeningSlots) {
    return
  }
  isOpeningSlots = true
  try {
    await readSlots(mode)
  } finally {
    isOpeningSlots = false
  }
}

async function readSlots(mode: 'save' | 'load') {
  const gameId = props.story.project.id
  if (mode === 'save') {
    const now = new Date()
    const save = await currentSave(now)
    const twoDigits = (value: number) => String(value).padStart(2, '0')
    const day = `${String(now.getFullYear())}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`
    const stamp = `${day} ${twoDigits(now.getHours())}h${twoDigits(now.getMinutes())}`
    saveFile.value = {
      url: URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' })),
      name: `${safeFileName(`${props.story.project.name} ${stamp}`, 'save')}.json`,
    }
  }
  const slots = [
    ...(mode === 'load' ? [{ slot: AUTOSAVE_SLOT, label: text.value.autosaveSlot }] : []),
    ...MANUAL_SLOTS.map(slot => ({ slot, label: text.value.slot(slot) })),
  ]
  slotSummaries.value = await Promise.all(
    slots.map(async summary => ({ ...summary, save: await props.saveStore.read(gameId, summary.slot) })),
  )
  openPanel.value = mode
}

async function pickSlot(slot: string) {
  const gameId = props.story.project.id
  const mode = openPanel.value
  openPanel.value = 'none'
  if (mode === 'save') {
    const isWritten = await props.saveStore.write(gameId, slot, await currentSave())
    showNotice(isWritten ? text.value.savedInSlot(slot) : text.value.saveFailed)
  } else {
    const save = await props.saveStore.read(gameId, slot)
    if (save !== null) {
      resume(save)
    }
  }
}

function goBackTo(stopIndex: number) {
  if (isGameLocked.value) {
    return
  }
  openPanel.value = 'none'
  isAuto.value = false
  errorMessage.value = null
  forgetTitleCard()
  act(() => {
    runtime.backTo(stopIndex)
    forgetPendingIfUndone()
  })
  showWholePage()
  replayVoice()
}

/** Starts the text once the animations the page waits for are over. */
function startTyping() {
  clearTimeout(typingTimer)
  visibleLength.value = 0
  if (playingVideo.value !== null) {
    return
  }
  const delayMilliseconds = splitAtFirstWait(page.value?.commandsBefore ?? []).untilWait.reduce(
    (total, command) => total + waitMillisecondsOf(command, runtime.context),
    0,
  )
  const type = settings.value.textSpeed === 0 ? showWholePage : typeNextCharacter
  if (delayMilliseconds > 0) {
    typingTimer = setTimeout(() => playHeldBackThen(type), delayMilliseconds)
  } else {
    playHeldBackThen(type)
  }
  continueSkipping()
}

/** Plays the tags a `[wait]` held back before the text, each wait in turn, then goes on. */
function playHeldBackThen(next: () => void) {
  if (!runtime.hasCommandsWaiting(0)) {
    next()
    return
  }
  let reachedCommands: StageCommand[] = []
  act(() => {
    reachedCommands = runtime.reachOffset(0, true)
  })
  typingTimer = setTimeout(
    () => playHeldBackThen(next),
    reachedCommands.reduce((total, command) => total + waitMillisecondsOf(command, runtime.context), 0),
  )
}

/** Passes the page if it was read before; new text, a choice or the end stops skipping. */
function continueSkipping() {
  clearTimeout(skipTimer)
  if (!isSkipping.value) {
    return
  }
  const shownPage = page.value
  if (shownPage === null || !(pageWasRead || props.skipsUnread)) {
    isSkipping.value = false
    return
  }
  skipTimer = setTimeout(() => {
    if (isSkipping.value && page.value === shownPage) {
      showWholePage()
      moveOnByItself()
    }
  }, SKIP_INTERVAL_MILLISECONDS)
}

function toggleSkipping() {
  if (isSkipping.value) {
    isSkipping.value = false
    clearTimeout(skipTimer)
  } else if (page.value !== null && (pageWasRead || props.skipsUnread)) {
    isSkipping.value = true
    continueSkipping()
  } else {
    showNotice(text.value.skipsReadTextOnly)
  }
}

/** Shows one more character, after the inline commands written at this point; `[wait]` and waited animations pause. */
function typeNextCharacter() {
  const text = page.value?.text
  if (text === undefined) {
    return
  }
  let reachedCommands: StageCommand[] = []
  act(() => {
    reachedCommands = runtime.reachOffset(visibleLength.value, true)
  })
  // A video reached in the text holds it back until it ends.
  if (visibleLength.value >= text.length || playingVideo.value !== null) {
    return
  }

  const waitMilliseconds = reachedCommands.reduce((total, command) => total + waitMillisecondsOf(command, runtime.context), 0)
  // Tags written after a `[wait]` at this point play once it is over, before the text goes on.
  if (runtime.hasCommandsWaiting(visibleLength.value)) {
    typingTimer = setTimeout(typeNextCharacter, waitMilliseconds)
    return
  }
  typingTimer = setTimeout(() => {
    visibleLength.value++
    typeNextCharacter()
  }, waitMilliseconds + 1000 / Math.max(1, settings.value.textSpeed))
}

function showWholePage() {
  clearTimeout(typingTimer)
  const currentPage = page.value
  if (currentPage !== null) {
    visibleLength.value = currentPage.text.length
    act(() => runtime.reachOffset(currentPage.text.length))
  }
}

/** First press shows the whole page at once; the next one moves on. */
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

/** The previous page comes back complete: it was already read. */
function goBack() {
  if (isGameLocked.value) {
    showNotice(lockedNote.value ?? '')
    return
  }
  if (!runtime.canGoBack) {
    return
  }
  isAuto.value = false
  errorMessage.value = null
  forgetTitleCard()
  act(() => {
    runtime.back()
    forgetPendingIfUndone()
  })
  showWholePage()
  replayVoice()
}

/** Gives the number typed, once the field takes it; nothing typed takes the number proposed. */
function answerNumber() {
  const reading = typedNumberReading.value
  if (reading === null || !isTypedNumberTaken.value) {
    return
  }
  typedNumber.value = ''
  decide(() => runtime.answerNumber('units' in reading ? reading.units : null))
}

/**
 * A value an author changed by hand in the State panel: the story reads it from now on, and what the
 * profile remembers or has seen is kept for the next previews, as a player's would be.
 */
function changeHeld(change: HeldChange) {
  runtime.change(change)
  snapshot.value = runtime.snapshot
  let recorded = recordMemories(progress.value, runtime.memoryIds, runtime.forgottenMemoryIds)
  if (change.type === 'ending') {
    recorded = { ...recorded, endingIds: runtime.endingIds }
  }
  recorded = recordLasting(recorded, runtime.lastingValues)
  keepProgress(recorded)
}

/** Gives the name typed; nothing typed keeps the default. */
function answer() {
  const typed = typedName.value
  typedName.value = ''
  decide(() => runtime.answer(typed))
}

/**
 * The time left to pick in a timed choice, counted while the choice is shown: a panel opened over it
 * pauses it. Nothing counts when the player asked choices to wait for them.
 */
const choiceTime = shallowRef<{ step: PlayerStep; leftMs: number; limitMs: number } | null>(null)
let choiceTimer: ReturnType<typeof setTimeout> | undefined
let choiceTimerStartedAt = 0

watch([() => snapshot.value.step, isHudShown, () => settings.value.untimedChoices], ([step, isShown, untimed]) => {
  pauseChoiceTimer()
  // Time runs only towards an option offered: one whose condition does not hold leaves the choice untimed.
  if (
    step.type !== 'choice'
    || step.choice.timeLimitMs === undefined
    || untimed
    || !step.choice.options.some(option => option.timeout === true)
  ) {
    choiceTime.value = null
    return
  }
  if (choiceTime.value?.step !== step) {
    choiceTime.value = { step, leftMs: step.choice.timeLimitMs, limitMs: step.choice.timeLimitMs }
  }
  if (isShown) {
    choiceTimerStartedAt = performance.now()
    choiceTimer = setTimeout(timeRunsOut, choiceTime.value.leftMs)
  }
})

function pauseChoiceTimer() {
  if (choiceTimer === undefined) {
    return
  }
  clearTimeout(choiceTimer)
  choiceTimer = undefined
  const time = choiceTime.value
  if (time !== null) {
    choiceTime.value = { ...time, leftMs: Math.max(0, time.leftMs - (performance.now() - choiceTimerStartedAt)) }
  }
}

function timeRunsOut() {
  choiceTimer = undefined
  const timeout = choice.value?.options.find(option => option.timeout === true)
  if (timeout !== undefined) {
    choose(timeout.id, false)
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

/** An option picked: by the player, a decision of theirs; or by the time running out, which is not one. */
function choose(optionId: string, isPlayersPick = true) {
  let recorded = progress.value
  if (makesMapPoints(runtime.snapshot.stage)) {
    pendingOption = currentPointKey === null ? null : { pointKey: currentPointKey, optionId }
    pendingChoiceCount = runtime.snapshot.choices.length + 1
    if (pendingOption !== null) {
      recorded = recordOptionPicked(recorded, pendingOption)
    }
  }
  keepProgress(isPlayersPick ? recordPlaying(recorded, new Date()) : recorded)
  playForward(() => runtime.choose(optionId))
}

function perform(action: PlayerAction) {
  // While the end screen asks about a new game, inputs wait for the answer.
  if (isConfirmingNewGame.value) {
    return
  }
  if (action === 'auto') {
    toggleAuto()
    return
  }
  // Folding the menu changes what shows, not where the story stands: auto and skipping go on. Over a
  // video, a title card or the end screen, no menu shows to fold.
  if (action === 'foldMenu') {
    if (isTextHidden.value) {
      isTextHidden.value = false
    } else if (isHudShown.value) {
      toggleMenu()
    }
    return
  }
  takeOverFromAuto()
  // A video is passed by moving on, or by skipping; going back, the menus and leaving still work over it.
  if (playingVideo.value !== null && (action === 'advance' || action === 'skip' || action === 'hideText')) {
    endVideo()
    return
  }
  if (isTextHidden.value && action !== 'fullscreen') {
    isTextHidden.value = false
    return
  }
  // A title card is passed by moving on: the text after it starts, nothing more. Skipping waits for the text.
  if (titleCard.value !== null && (action === 'advance' || action === 'skip')) {
    if (action === 'advance') {
      dismissTitleCard()
    }
    return
  }
  if (action !== 'skip' && isSkipping.value) {
    isSkipping.value = false
    clearTimeout(skipTimer)
    return
  }
  switch (action) {
    case 'advance':
      advance()
      break
    case 'back':
      goBack()
      break
    case 'log':
      openLog()
      break
    case 'journal':
      if (isJournalOffered.value) {
        openPanel.value = 'journal'
      }
      break
    case 'save':
    case 'load':
      // A game at its end has nothing left to save; an earlier save can still be loaded.
      if (action === 'load' || snapshot.value.step.type !== 'end') {
        void openSlots(action)
      }
      break
    case 'map':
      if (isMapOffered.value) {
        openMap()
      }
      break
    case 'skip':
      toggleSkipping()
      break
    case 'hideText':
      isTextHidden.value = true
      break
    case 'settings':
      openPanel.value = 'settings'
      break
    case 'fullscreen':
      toggleFullscreen()
      break
    case 'leave':
      leave()
      break
  }
}

function onKeydown(event: KeyboardEvent) {
  // Typing a name is not playing: its letters and Space are the player's; Escape still leaves.
  if (event.target instanceof HTMLInputElement && event.target.type === 'text' && event.code !== 'Escape') {
    return
  }
  // A key that brought the player here (Enter on a card, the map's key closing the map) is not its own.
  if (event.timeStamp < mountedAt || !isPlainKeyPress(event)) {
    return
  }
  const action = actionForKey(bindings.value, event.code)
  if (action === null) {
    return
  }
  // A key held down repeats moving on and going back only: a panel or a mode held would flicker.
  if (event.repeat && action !== 'advance' && action !== 'back') {
    event.preventDefault()
    return
  }
  // While the end screen asks about a new game, Escape answers the question and other keys wait for it.
  if (isConfirmingNewGame.value) {
    if (action === 'leave') {
      event.preventDefault()
      void cancelNewGame()
    }
    return
  }
  // A panel takes the keyboard: Escape (or the key that opens it) closes it, its buttons do the rest.
  if (openPanel.value !== 'none') {
    if (action === 'leave' || action === openPanel.value) {
      event.preventDefault()
      openPanel.value = 'none'
    }
    return
  }
  const isActivatingButton = event.target instanceof HTMLButtonElement
    && (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter')
  if (isActivatingButton) {
    return
  }
  event.preventDefault()
  perform(action)
}

/**
 * A finger on the stage: a tap is the browser's click, a long press the right button's action, a
 * swipe to the right goes back and one to the left moves on. Touches starting on a button, a field
 * or a grid's tile are theirs, and an open panel takes its own.
 */
/** What a mouse button is bound to, done unless a panel is open: the left (a tap), the right (a long press), a side one. */
function performMouseButton(button: number) {
  const action = actionForMouseButton(bindings.value, button)
  if (openPanel.value === 'none' && action !== null) {
    perform(action)
  }
}

const touch = createTouchTracker({
  accepts: event =>
    openPanel.value === 'none'
    && !(event.target instanceof Element && event.target.closest('button, input, select, textarea, a, label, [role="grid"]') !== null),
  onLongPress: () => performMouseButton(MOUSE_BUTTON.secondary),
  onSwipe: gesture => {
    const action = actionForSwipe(gesture)
    if (openPanel.value === 'none' && action !== null) {
      perform(action)
    }
  },
})

function onScreenClick(event: MouseEvent) {
  if (touch.swallowsClick() || openPanel.value !== 'none') {
    return
  }
  const isBounce = event.timeStamp - lastClickTime < MINIMUM_CLICK_INTERVAL_MILLISECONDS
  lastClickTime = event.timeStamp
  if (!isBounce) {
    performMouseButton(event.button)
  }
}

/**
 * The side buttons of a mouse navigate the browser history, which would leave the game: their
 * default action is cancelled on press and release.
 */
function isSideButton(event: MouseEvent): boolean {
  return event.button === MOUSE_BUTTON.back || event.button === MOUSE_BUTTON.forward
}

function onMouseDown(event: MouseEvent) {
  if (isSideButton(event)) {
    event.preventDefault()
  }
}

function onMouseUp(event: MouseEvent) {
  if (!isSideButton(event)) {
    return
  }
  event.preventDefault()
  performMouseButton(event.button)
}

/** The right button opens no browser menu over the game: it does what it is bound to. */
function onContextMenu(event: MouseEvent) {
  event.preventDefault()
  // A finger's long press is told by the touch tracker, the same on every device.
  if (!touch.isFromTouch(event)) {
    performMouseButton(MOUSE_BUTTON.secondary)
  }
}

function onWheel(event: WheelEvent) {
  if (openPanel.value !== 'none') {
    return
  }
  const action = actionForWheel(bindings.value, event.deltaY)
  if (action === null || event.timeStamp - lastWheelTime < MINIMUM_WHEEL_INTERVAL_MILLISECONDS) {
    return
  }
  lastWheelTime = event.timeStamp
  perform(action)
}

const viewport = useTemplateRef<HTMLElement>('viewport')
const scale = useStageScale(viewport)
const { isFullscreen, toggleFullscreen } = useFullscreen(() => showNotice(text.value.fullscreenUnavailable))

/**
 * The interface (text box, menus, panels) is laid out on a stage this many times smaller, then drawn
 * that much larger over the pictures, which keep the whole stage: everything in it grows, a game's
 * own CSS included, and its layout fits the smaller stage.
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
 * The menu stays above the text box, which grows with text the player chose larger. Without a text
 * box, it keeps its place on the stage, whatever the interface's size, but over a choice drawn
 * below, which takes the text box's place.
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

/** Follows the height of an element while it is shown; null once it is gone. */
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
 * How far the gauges' stacks reach into the stage: the top ones from its top edge, the bottom ones
 * from its bottom edge, standing above the menu as it is now, the widest from its side; 0 where none stands.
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
 * The grid of a `[grid]` takes the stage above the menu, as wide as the text box at most, clear of
 * the gauges: between their stacks, or below and above them across the stage, whichever draws its
 * tiles larger.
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
  mountedAt = performance.now()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  progress.value = await props.saveStore.readProgress(props.story.project.id) ?? progress.value
  // Left while the progress was read: nothing to start, and no listener the unmounting could remove.
  if (isLeaving) {
    return
  }
  window.addEventListener('pagehide', notePlayedNow)
  document.addEventListener('visibilitychange', notePlayedWhenHidden)
  runtime.useClock({ now: () => new Date(), minutesAway: minutesAway(progress.value, new Date()) })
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
  playingSounds.forEach(sound => sound.pause())
  stopVoice()
  clearTimeout(choiceTimer)
  clearTimeout(autoTimer)
  clearTimeout(coverTimer)
  window.removeEventListener('mousedown', onMouseDown)
  window.removeEventListener('mouseup', onMouseUp)
  window.removeEventListener('pagehide', notePlayedNow)
  document.removeEventListener('visibilitychange', notePlayedWhenHidden)
  clearTimeout(typingTimer)
  clearTimeout(noticeTimer)
  clearTimeout(preparingTimer)
  clearTimeout(titleCardTimer)
  forgetSaveFile()
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== authorSheet)
  isLeaving = true
  loadedFonts.forEach(face => document.fonts.delete(face))
  clearTimeout(skipTimer)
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
          v-if="askedNumber.minimum !== null || askedNumber.maximum !== null"
          class="ask-bounds"
        >
          {{ askedNumber.minimum !== null && askedNumber.maximum !== null ? text.numberBetween(askedNumber.minimum, askedNumber.maximum)
            : askedNumber.minimum !== null ? text.numberAtLeast(askedNumber.minimum) : text.numberAtMost(askedNumber.maximum ?? '') }}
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

/* Above the box and the speaker's name plate, wherever it stands; ☰ at the end of its last row. */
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

/* A chapter's title over the stage, before its text; the style `chapter title` and the game's CSS give it its looks. */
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
