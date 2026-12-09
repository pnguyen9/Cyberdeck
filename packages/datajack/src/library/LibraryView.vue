<script lang="ts">
/**
 * The game unfolded in each profile's library, kept while Datajack runs: back from playing it, its
 * panel is still open, its card focused.
 */
const openGameByProfile = new Map<string, string>()
</script>

<script setup lang="ts">
import {
  emptyProgressOf,
  languageName,
  mergeProgress,
  parseProgress,
  parseSave,
  type PlayableStory,
  type ProgressData,
  type SaveData,
} from '@cyberdeck/core'
import {
  AboutApp,
  AppLookButton,
  NewVersionBar,
  SampleNotLoadedNote,
  AUTOSAVE_SLOT,
  LanguageSelect,
  SampleCard,
  isHosted,
  renderedElements,
  useAboutApp,
  useLocale,
  useMessages,
  type ErasedData,
  type LanguageChoice,
  type SampleIndexEntry,
  type SaveStore,
} from '@cyberdeck/stage'
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { describeError } from '../i18n/errorMessages'
import { describeInstall, describeSampleInstall, libraryMessages } from '../i18n/libraryMessages'
import { pinMessages } from '../i18n/pinMessages'
import { usePinAsk } from '../profiles/pinAsk'
import { isProfileFile } from '../profiles/profileFile'
import LockIcon from '../profiles/LockIcon.vue'
import PinDialog from '../profiles/PinDialog.vue'
import type { ProfileLocks } from '../profiles/profileLocks'
import type { Profile } from '../profiles/profileStore'
import { movedCardIndex } from './gameGrid'
import GameCover from './GameCover.vue'
import { builtInSamples, installedSamples, installSample, SampleNotLoaded } from './builtInSamples'
import type { GameLibrary, LibraryEntry } from './gameLibrary'
import { sampleState } from './sampleShelf'

const props = defineProps<{ library: GameLibrary; saveStore: SaveStore; profile: Pick<Profile, 'id' | 'name'>; locks: ProfileLocks }>()
const languageChoice = defineModel<LanguageChoice>('languageChoice', { required: true })
const emit = defineEmits<{
  play: [story: PlayableStory, resumeFrom: SaveData | null]
  map: [story: PlayableStory]
  gallery: [story: PlayableStory]
  settings: []
  gameSettings: [gameId: string, gameName: string]
  switchProfile: []
}>()

const entries = shallowRef<LibraryEntry[]>([])
const autosaves = shallowRef<ReadonlyMap<string, SaveData>>(new Map())
const progressByGame = shallowRef<ReadonlyMap<string, ProgressData>>(new Map())
const isLoaded = ref(false)
const isInstalling = ref(false)
const isDraggingOver = ref(false)
const message = ref<string | null>(null)
const errorMessage = ref<string | null>(null)
/** The game whose removal, restart over an autosave, or erasing waits for confirmation. */
const confirming = ref<{ gameId: string; action: 'remove' | 'restart' | 'erase' } | null>(null)
const shownCredits = ref<string | null>(null)
const locale = useLocale()
const text = useMessages(libraryMessages)
const pinText = useMessages(pinMessages)
/** A profile with a PIN asks for it again before its saves or progress are erased, and before its PIN is changed. */
const { asked: pinAsked, withPin, managePin, pinDone, pinClosed } = usePinAsk(props.locks)
/** Whether this profile has a PIN, for the header's button: read again whenever the dialog sets, changes or removes it. */
const hasPin = ref(props.locks.isLocked(props.profile.id))
function choosePin() {
  managePin(props.profile, said => {
    hasPin.value = props.locks.isLocked(props.profile.id)
    message.value = said
    errorMessage.value = null
  })
}
const errorText = (error: unknown) => describeError(error, locale.value)

/**
 * The language each game is played in: the one the profile picked for it, kept in its progress; else
 * Datajack's own, when the game has it; else the story's first.
 */
function languageOf(entry: LibraryEntry): string {
  const kept = progressByGame.value.get(entry.id)?.language
  if (kept !== undefined && entry.languages.includes(kept)) {
    return kept
  }
  return entry.languages.find(language => language.split('-')[0] === locale.value) ?? entry.languages[0] ?? locale.value
}
async function pickLanguage(entry: LibraryEntry, language: string) {
  const progress = { ...progressByGame.value.get(entry.id) ?? emptyProgressOf({ id: entry.id, name: entry.name }), language }
  progressByGame.value = new Map([...progressByGame.value, [entry.id, progress]])
  await props.saveStore.writeProgress(entry.id, progress)
}

const cards = computed(() => entries.value.map(entry => {
  const installed = entry.chapters.filter(chapter => chapter.included)
  // Chapters left out that their author keeps quiet about are not counted either.
  const listedCount = entry.chapters.filter(chapter => chapter.included || chapter.listed !== false).length
  // Chapters left out without their titles, as their author may choose, are only counted.
  const missing = entry.chapters.flatMap(chapter => chapter.included || chapter.title === null ? [] : [chapter.title])
  const progress = progressByGame.value.get(entry.id) ?? null
  return {
    entry,
    installedCount: installed.length,
    listedCount,
    missing,
    autosave: autosaves.value.get(entry.id) ?? null,
    hasMap: (progress?.points.length ?? 0) > 0,
    endingsReached: progress?.endingIds.length ?? 0,
    language: languageOf(entry),
    /** Each language by its own name, as players look for theirs. */
    languageNames: entry.languages.map(language => ({ code: language, name: languageName(language, language) ?? language })),
    illustrationsSeen: progress?.illustrationIds.length ?? 0,
  }
}))

/** The game whose card is unfolded, its full card in a panel below the card's row. */
const openGameId = ref<string | null>(openGameByProfile.get(props.profile.id) ?? null)
/** The card Tab stops at in the grid, and the arrows move from: the last one focused or clicked. */
const selectedGameId = ref<string | null>(openGameId.value)
const openIndex = computed(() => cards.value.findIndex(card => card.entry.id === openGameId.value))
const selectedIndex = computed(() => Math.max(cards.value.findIndex(card => card.entry.id === selectedGameId.value), 0))
const gameList = useTemplateRef<HTMLElement>('gameList')
const cardButtons = useTemplateRef<HTMLElement[]>('cardButtons')
const cardButton = (gameId: string) => cardButtons.value?.find(button => button.dataset.gameId === gameId)

/** The grid's columns, as the page's width lays them out: the arrows move by rows of them. */
function columnCount(): number {
  const list = gameList.value
  return list === null ? 1 : Math.max(getComputedStyle(list).gridTemplateColumns.split(' ').filter(track => track !== '').length, 1)
}

watch(openGameId, gameId => {
  if (gameId === null) {
    openGameByProfile.delete(props.profile.id)
  } else {
    openGameByProfile.set(props.profile.id, gameId)
  }
})

function toggleGame(gameId: string) {
  selectedGameId.value = gameId
  confirming.value = null
  openGameId.value = openGameId.value === gameId ? null : gameId
}

function moveBetweenCards(event: KeyboardEvent, index: number) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return
  }
  const moved = movedCardIndex(event.key, index, cards.value.length, columnCount())
  if (moved === null) {
    return
  }
  event.preventDefault()
  const gameId = cards.value[moved]?.entry.id
  if (gameId !== undefined) {
    selectedGameId.value = gameId
    cardButton(gameId)?.focus()
  }
}

/** The open panel's buttons that ask a question, by the question; one panel at most is open. */
const askingButtons = renderedElements()

/** In the grid's loop, a list: one question at most is asked. */
const cancelButtons = useTemplateRef<HTMLElement[]>('cancelButtons')

/** A question asked takes the focus to its Cancel, the button that changes nothing. */
watch(confirming, async (asked, before) => {
  if (asked !== null && before === null) {
    await nextTick()
    cancelButtons.value?.[0]?.focus()
  }
})

/** A question cancelled: the focus goes back to the button that asked it. */
async function cancelConfirming() {
  const action = confirming.value?.action
  confirming.value = null
  await nextTick()
  if (action !== undefined) {
    askingButtons.get(action)?.focus()
  }
}

/** Escape in the panel cancels its question, if it asks one, or else folds it, the focus back on its card. */
function foldPanel() {
  const gameId = openGameId.value
  if (gameId === null) {
    return
  }
  if (confirming.value !== null) {
    void cancelConfirming()
    return
  }
  confirming.value = null
  openGameId.value = null
  cardButton(gameId)?.focus()
}

onMounted(async () => {
  await refresh()
  const remembered = openGameId.value
  if (remembered !== null) {
    await nextTick()
    cardButton(remembered)?.focus()
  }
})
watch(() => props.saveStore, refresh)

async function refresh() {
  try {
    entries.value = await props.library.list(props.profile.id)
    // A game removed or erased folds away: installed again, it shows closed, as any new game.
    if (!entries.value.some(entry => entry.id === openGameId.value)) {
      openGameId.value = null
    }
    const found = await Promise.all(
      entries.value.map(async entry => [entry.id, await props.saveStore.read(entry.id, AUTOSAVE_SLOT)] as const),
    )
    autosaves.value = new Map(found.filter((pair): pair is readonly [string, SaveData] => pair[1] !== null))
    const progress = await Promise.all(entries.value.map(async entry => [entry.id, await props.saveStore.readProgress(entry.id)] as const))
    progressByGame.value = new Map(progress.filter((pair): pair is readonly [string, ProgressData] => pair[1] !== null))
  } catch (error) {
    errorMessage.value = errorText(error)
  } finally {
    isLoaded.value = true
  }
}

/** The games picked; the field emptied, so that the same file picked again, a game removed then installed anew, is read again. */
function installChosen(input: HTMLInputElement) {
  const files = [...(input.files ?? [])]
  input.value = ''
  void install(files)
}

async function install(files: readonly File[]) {
  if (files.length === 0) {
    return
  }
  isInstalling.value = true
  message.value = null
  errorMessage.value = null
  const reports: string[] = []
  for (const file of files) {
    let bytes: Uint8Array<ArrayBuffer> | null = null
    try {
      bytes = new Uint8Array(await file.arrayBuffer())
      reports.push(describeInstall(await props.library.install(bytes, props.profile.id), text.value))
    } catch (error) {
      // A profile file goes to the profiles screen: the player is told where, not that it is no game.
      errorMessage.value = text.value.fileError(
        file.name,
        bytes !== null && isProfileFile(bytes) ? text.value.profileNotGame : errorText(error),
      )
    }
  }
  message.value = reports.length === 0 ? null : reports.join(' ')
  isInstalling.value = false
  await refresh()
}

/** What the shelf installed, read again after each installation. */
const shelfRecord = ref(installedSamples(props.profile.id))
/** The sample being loaded, whose button waits. */
const loadingSampleId = ref<string | null>(null)
const shelf = computed(() => {
  const libraryIds = new Set(entries.value.map(entry => entry.id))
  return builtInSamples.map(sample => ({ sample, state: sampleState(sample, libraryIds, shelfRecord.value) }))
})

/** What the shelf says of the last installation, by the sample's card, where the player is looking. */
/** `notLoaded`: the sample's files could not be had, which a new version of Datajack may explain. */
const sampleReport = ref<{ sampleId: string; text: string; isError: boolean; notLoaded?: boolean } | null>(null)
const reportElements = renderedElements()
const about = useAboutApp()

async function addSample(sample: SampleIndexEntry) {
  loadingSampleId.value = sample.id
  sampleReport.value = null
  try {
    sampleReport.value = {
      sampleId: sample.id,
      text: describeSampleInstall(await installSample(props.library, sample, props.profile.id), text.value),
      isError: false,
    }
  } catch (error) {
    const notLoaded = error instanceof SampleNotLoaded
    const isOnHost = about !== null && isHosted(about.howItRuns)
    sampleReport.value = {
      sampleId: sample.id,
      text: notLoaded ? text.value.sampleNotLoaded(sample.name, isOnHost) : errorText(error),
      isError: true,
      notLoaded,
    }
    if (notLoaded && isOnHost) {
      // This page may be an older release, kept on the device, whose sample the host no longer has.
      about.isNewVersionPutOff.value = false
      about.checkNewVersion()
    }
  }
  shelfRecord.value = installedSamples(props.profile.id)
  loadingSampleId.value = null
  await refresh()
  // The button may be gone, a label in its place: the report takes the focus.
  await nextTick()
  reportElements.get(sample.id)?.focus()
}

async function play(entry: LibraryEntry, resumeFrom: SaveData | null) {
  confirming.value = null
  try {
    // A save is resumed in the language it was played in, when the game still has it.
    const language =
      resumeFrom?.language !== undefined && entry.languages.includes(resumeFrom.language) ? resumeFrom.language : languageOf(entry)
    emit('play', await props.library.open(entry.id, props.profile.id, language), resumeFrom)
  } catch (error) {
    errorMessage.value = text.value.cannotOpen(entry.name, errorText(error))
  }
}

async function openMap(entry: LibraryEntry, view: 'map' | 'gallery' = 'map') {
  try {
    const story = await props.library.open(entry.id, props.profile.id, languageOf(entry))
    if (view === 'map') {
      emit('map', story)
    } else {
      emit('gallery', story)
    }
  } catch (error) {
    errorMessage.value = text.value.cannotOpen(entry.name, errorText(error))
  }
}

function startOver(entry: LibraryEntry, hasAutosave: boolean) {
  if (hasAutosave && confirming.value?.gameId !== entry.id) {
    confirming.value = { gameId: entry.id, action: 'restart' }
    return
  }
  void play(entry, null)
}

/** Erases one game's saves, or its progress, or both; the game stays installed. */
function eraseGameData(entry: LibraryEntry, erased: ErasedData) {
  withPin(props.profile, 'confirm', () => eraseGameDataNow(entry, erased))
}

async function eraseGameDataNow(entry: LibraryEntry, erased: ErasedData) {
  confirming.value = null
  await props.saveStore.eraseGame(entry.id, erased)
  message.value = text.value.erasedGameData(entry.name, erased)
  await refresh()
}

/** The focus moves on to the card that takes the removed game's place, or the one before it at the end. */
async function remove(entry: LibraryEntry) {
  const index = cards.value.findIndex(card => card.entry.id === entry.id)
  confirming.value = null
  await props.library.remove(entry.id, props.profile.id)
  message.value = text.value.removed(entry.name)
  await refresh()
  const next = cards.value[Math.min(index, cards.value.length - 1)]?.entry.id
  if (next !== undefined) {
    selectedGameId.value = next
    await nextTick()
    cardButton(next)?.focus()
  }
}

/** Erasing what Datajack keeps waits for the player to say what. */
const isConfirmingErase = ref(false)

/** The profile's library is emptied, the other profiles' left alone; erasing its saves and progress asks for its PIN. */
function eraseAll(withSaves: boolean) {
  if (withSaves) {
    withPin(props.profile, 'confirm', () => eraseAllNow(true))
  } else {
    void eraseAllNow(false)
  }
}

async function eraseAllNow(withSaves: boolean) {
  isConfirmingErase.value = false
  confirming.value = null
  try {
    await props.library.removeAll(props.profile.id)
    if (withSaves) {
      await props.saveStore.eraseAll()
    }
    message.value = withSaves ? text.value.erasedWithSaves : text.value.erased
  } catch (error) {
    errorMessage.value = errorText(error)
  }
  await refresh()
}

/** Opens a save from a file, from this computer or another: its game must be installed. */
async function loadSave(file: File | undefined) {
  if (file === undefined) {
    return
  }
  message.value = null
  errorMessage.value = null
  const read = await readSaveOrProgress(file)
  if (read === null) {
    errorMessage.value = text.value.notASave(file.name)
    return
  }
  if ('progress' in read) {
    await loadProgress(file.name, read.progress)
    return
  }
  const save = read.save
  const entry = entries.value.find(candidate => candidate.id === save.game.id)
  if (entry === undefined) {
    errorMessage.value = text.value.gameNotInstalled(file.name, save.game.name)
    return
  }
  await play(entry, save)
}

/** A save, or a game's progress, read from a file; null for anything else. */
async function readSaveOrProgress(file: File): Promise<{ save: SaveData } | { progress: ProgressData } | null> {
  try {
    const value: unknown = JSON.parse(await file.text())
    const save = parseSave(value)
    if (save !== null) {
      return { save }
    }
    const progress = parseProgress(value)
    return progress === null ? null : { progress }
  } catch {
    return null
  }
}

/** A game's progress joined to the profile's: carried from another computer or another build. */
async function loadProgress(fileName: string, progress: ProgressData) {
  const entry = entries.value.find(candidate => candidate.id === progress.game.id)
  if (entry === undefined) {
    errorMessage.value = text.value.progressOfGameNotInstalled(fileName, progress.game.name)
    return
  }
  const own = await props.saveStore.readProgress(entry.id) ?? emptyProgressOf({ id: entry.id, name: entry.name })
  if (!await props.saveStore.writeProgress(entry.id, mergeProgress(own, progress))) {
    errorMessage.value = text.value.progressNotWritten(entry.name)
    return
  }
  message.value = text.value.progressLoaded(entry.name)
  await refresh()
}

const PROGRESS_FILE_KEPT_MILLISECONDS = 60_000

/** The progress of a game as a file, made as the link is followed: the link then downloads it. */
function prepareProgressFile(event: MouseEvent, entry: LibraryEntry) {
  const progress = progressByGame.value.get(entry.id)
  const link = event.currentTarget as HTMLAnchorElement
  if (progress === undefined) {
    event.preventDefault()
    return
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' }))
  link.href = url
  setTimeout(() => URL.revokeObjectURL(url), PROGRESS_FILE_KEPT_MILLISECONDS)
}

function onSaveChosen(input: HTMLInputElement) {
  void loadSave(input.files?.[0])
  // The same file chosen again is a new load.
  input.value = ''
}

/** Saves dropped are opened, anything else is installed as a game. */
function onDrop(event: DragEvent) {
  isDraggingOver.value = false
  const files = [...(event.dataTransfer?.files ?? [])]
  const save = files.find(file => file.name.toLowerCase().endsWith('.json'))
  if (save !== undefined) {
    void loadSave(save)
    return
  }
  void install([...(event.dataTransfer?.files ?? [])])
}
</script>

<template>
  <main
    class="app-screen library"
    :class="{ dragging: isDraggingOver }"
    @dragover.prevent="isDraggingOver = true"
    @dragleave.self="isDraggingOver = false"
    @drop.prevent="onDrop"
  >
    <NewVersionBar />
    <header class="header">
      <h1>Datajack</h1>
      <!-- Two groups, each wrapping whole: the profile line, when it does not fit, moves to a row of its own. -->
      <div class="header-tools">
        <div class="header-group">
          <label class="language-field">
            <span>{{ text.language }}</span>
            <LanguageSelect v-model="languageChoice" />
          </label>
          <button
            class="button"
            @click="emit('settings')"
          >{{ text.settings }}</button>
          <AppLookButton class="button" />
          <button
            class="button pin-button"
            aria-haspopup="dialog"
            @click="choosePin"
          >
            <template v-if="hasPin"><LockIcon /> {{ pinText.pin }}</template>
            <template v-else>{{ pinText.addPin }}</template>
          </button>
        </div>
        <button
          class="profile-button"
          @click="emit('switchProfile')"
        >{{ profile.name }} <span class="switch">· {{ text.switchProfile }}</span></button>
      </div>
    </header>

    <div class="toolbar">
      <label
        class="add-button"
        :class="{ busy: isInstalling }"
      >
        <input
          class="file-input"
          type="file"
          accept=".zip,application/zip"
          multiple
          :disabled="isInstalling"
          @change="installChosen($event.target as HTMLInputElement)"
        >
        {{ isInstalling ? text.installing : text.addGame }}
      </label>
      <label class="load-button">
        <input
          class="file-input"
          type="file"
          accept=".json,application/json"
          @change="onSaveChosen($event.target as HTMLInputElement)"
        >
        {{ text.loadSave }}
      </label>
      <span
        class="hint"
      >{{ text.dropHint.beforeGame }}<code>.zip</code>{{ text.dropHint.beforeSave }}<code>.json</code>{{ text.dropHint.after }}</span>
    </div>
    <p
      v-if="message !== null"
      class="message"
      role="status"
    >{{ message }}</p>
    <p
      v-if="errorMessage !== null"
      class="error"
      role="alert"
    >{{ errorMessage }}</p>

    <p
      v-if="isLoaded && cards.length === 0"
      class="empty"
    >
      {{ text.noGames.before }}<code>.zip</code>{{ text.noGames.after }}
    </p>

    <template v-if="cards.length > 0">
      <h2
        id="games-title"
        class="section-title"
      >{{ text.yourGames }}</h2>
      <p
        id="games-keys"
        hidden
      >{{ text.gameKeys }}</p>
      <!-- One stop for Tab: the selected card takes it, the arrows move between cards. -->
      <ul
        ref="gameList"
        class="games"
        aria-labelledby="games-title"
      >
        <template
          v-for="(card, index) in cards"
          :key="card.entry.id"
        >
          <li class="game-tile">
            <button
              ref="cardButtons"
              :data-game-id="card.entry.id"
              class="game-card"
              :class="{ open: index === openIndex }"
              :tabindex="index === selectedIndex ? 0 : -1"
              :aria-expanded="index === openIndex"
              :aria-controls="index === openIndex ? 'game-panel' : undefined"
              aria-describedby="games-keys"
              @click="toggleGame(card.entry.id)"
              @focus="selectedGameId = card.entry.id"
              @keydown="moveBetweenCards($event, index)"
            >
              <GameCover
                class="card-cover"
                :name="card.entry.name"
                :cover-url="card.entry.coverUrl"
              />
              <span class="card-name">{{ card.entry.name }} <span class="release">{{ card.entry.release }}</span></span>
            </button>
          </li>
          <!-- Right after its card, across the grid: the row's other cards fill in before it. -->
          <li
            v-if="index === openIndex"
            id="game-panel"
            class="game"
            @keydown.esc="foldPanel"
          >
            <GameCover
              :name="card.entry.name"
              :cover-url="card.entry.coverUrl"
            />
            <div class="details">
              <h3>{{ card.entry.name }} <span class="release">{{ card.entry.release }}</span></h3>
              <p
                v-if="card.entry.description !== ''"
                class="description"
              >{{ card.entry.description }}</p>
              <label
                v-if="card.languageNames.length > 1"
                class="story-language"
              >
                <span>{{ text.storyLanguage }}</span>
                <select
                  :value="card.language"
                  @change="pickLanguage(card.entry, ($event.target as HTMLSelectElement).value)"
                >
                  <option
                    v-for="language in card.languageNames"
                    :key="language.code"
                    :value="language.code"
                  >{{ language.name }}</option>
                </select>
              </label>
              <p class="chapters">
                <template v-if="card.installedCount === card.listedCount">{{ text.chapterCount(card.installedCount) }}</template>
                <template v-else>{{ text.someChapters(card.installedCount, card.listedCount, card.missing) }}</template>
                <template
                  v-if="card.entry.endingCount > 0"
                > · {{ text.endingsReached(card.endingsReached, card.entry.endingCount) }}</template>
                <template
                  v-if="card.entry.illustrationCount > 0"
                > · {{ text.illustrationsSeen(card.illustrationsSeen, card.entry.illustrationCount) }}</template>
              </p>

              <div
                v-if="confirming?.gameId === card.entry.id"
                class="confirmation"
              >
                <template v-if="confirming.action === 'remove'">
                  <p>{{ text.confirmRemove(card.entry.name) }}</p>
                  <div class="actions">
                    <button
                      class="button danger"
                      @click="remove(card.entry)"
                    >{{ text.remove }}</button>
                    <button
                      ref="cancelButtons"
                      class="button"
                      @click="cancelConfirming"
                    >{{ text.cancel }}</button>
                  </div>
                </template>
                <template v-else-if="confirming.action === 'erase'">
                  <p>{{ text.confirmEraseGame(card.entry.name) }}</p>
                  <div class="actions">
                    <button
                      class="button danger"
                      @click="eraseGameData(card.entry, { saves: false, progress: true })"
                    >{{ text.eraseProgress }}</button>
                    <button
                      class="button danger"
                      @click="eraseGameData(card.entry, { saves: true, progress: false })"
                    >{{ text.eraseSaves }}</button>
                    <button
                      class="button danger"
                      @click="eraseGameData(card.entry, { saves: true, progress: true })"
                    >{{ text.eraseBoth }}</button>
                    <button
                      ref="cancelButtons"
                      class="button"
                      @click="cancelConfirming"
                    >{{ text.cancel }}</button>
                  </div>
                </template>
                <template v-else>
                  <p>{{ text.confirmStartOver }}</p>
                  <div class="actions">
                    <button
                      class="button primary"
                      @click="play(card.entry, null)"
                    >{{ text.startOver }}</button>
                    <button
                      ref="cancelButtons"
                      class="button"
                      @click="cancelConfirming"
                    >{{ text.cancel }}</button>
                  </div>
                </template>
              </div>
              <div
                v-else
                class="actions"
              >
                <button
                  v-if="card.autosave !== null"
                  class="button primary"
                  @click="play(card.entry, card.autosave)"
                >{{ text.continue }}</button>
                <button
                  :ref="element => askingButtons.keep('restart', element)"
                  class="button"
                  :class="{ primary: card.autosave === null }"
                  @click="startOver(card.entry, card.autosave !== null)"
                >
                  {{ card.autosave === null ? text.play : text.newGame }}
                </button>
                <button
                  v-if="card.hasMap"
                  class="button"
                  @click="openMap(card.entry)"
                >{{ text.map }}</button>
                <button
                  v-if="card.entry.illustrationCount > 0"
                  class="button"
                  @click="openMap(card.entry, 'gallery')"
                >{{ text.gallery }}</button>
                <button
                  v-if="card.entry.credits !== ''"
                  class="link-button"
                  @click="shownCredits = shownCredits === card.entry.id ? null : card.entry.id"
                >{{ text.credits }}</button>
                <a
                  v-if="progressByGame.has(card.entry.id)"
                  class="link-button"
                  href="#"
                  :download="text.progressFileName(card.entry.name)"
                  @click="prepareProgressFile($event, card.entry)"
                >{{ text.progressToFile }}</a>
                <button
                  class="link-button"
                  @click="emit('gameSettings', card.entry.id, card.entry.name)"
                >{{ text.settings }}</button>
                <button
                  :ref="element => askingButtons.keep('erase', element)"
                  class="link-button"
                  @click="confirming = { gameId: card.entry.id, action: 'erase' }"
                >{{ text.eraseGameData }}</button>
                <button
                  :ref="element => askingButtons.keep('remove', element)"
                  class="link-button"
                  @click="confirming = { gameId: card.entry.id, action: 'remove' }"
                >{{ text.remove }}</button>
              </div>
              <p
                v-if="shownCredits === card.entry.id"
                class="credits"
              >{{ card.entry.credits }}</p>
            </div>
          </li>
        </template>
      </ul>
    </template>

    <section
      class="shelf"
      aria-labelledby="samples-title"
    >
      <h2
        id="samples-title"
        class="section-title"
      >{{ text.samples }}</h2>
      <p class="hint">{{ text.samplesIntro }}</p>
      <ul class="samples">
        <SampleCard
          v-for="{ sample, state } in shelf"
          :key="sample.id"
          :sample="sample"
        >
          <p
            v-if="state === 'update'"
            class="hint"
          >{{ text.sampleChanged }}</p>
          <button
            v-if="state !== 'inLibrary'"
            class="button"
            :class="{ primary: state === 'add' }"
            :disabled="loadingSampleId !== null"
            @click="addSample(sample)"
          >
            {{ loadingSampleId === sample.id ? text.installing : state === 'add' ? text.addToLibrary : text.updateSample }}
          </button>
          <span
            v-else
            class="in-library"
          >{{ text.inYourLibrary }}</span>
          <p
            v-if="sampleReport?.sampleId === sample.id"
            :ref="element => reportElements.keep(sample.id, element)"
            tabindex="-1"
            :class="sampleReport?.isError ? 'error' : 'message'"
            :role="sampleReport?.isError ? 'alert' : 'status'"
          >
            <SampleNotLoadedNote
              v-if="sampleReport?.notLoaded"
              :sample="sample.name"
              :otherwise="sampleReport.text"
            />
            <template v-else>{{ sampleReport?.text }}</template>
          </p>
        </SampleCard>
      </ul>
    </section>

    <section class="erase">
      <button
        v-if="!isConfirmingErase"
        class="link-button"
        @click="isConfirmingErase = true"
      >{{ text.eraseAll }}</button>
      <div
        v-else
        class="confirmation"
      >
        <p>{{ text.confirmErase }}</p>
        <div class="actions">
          <button
            class="button danger"
            @click="eraseAll(false)"
          >{{ text.eraseGames }}</button>
          <button
            class="button danger"
            @click="eraseAll(true)"
          >{{ text.eraseGamesAndSaves }}</button>
          <button
            class="button"
            @click="isConfirmingErase = false"
          >{{ text.cancel }}</button>
        </div>
      </div>
    </section>
    <PinDialog
      v-if="pinAsked !== null"
      :locks="locks"
      :profile="pinAsked.profile"
      :purpose="pinAsked.purpose"
      @done="pinDone"
      @close="pinClosed"
    />
    <AboutApp />
  </main>
</template>

<style scoped>
.library {
  max-width: 880px;
  padding: 32px 16px;
}

.library.dragging {
  outline: 2px dashed var(--look-accent);
  outline-offset: -8px;
}

.header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px 16px;
}

h1 {
  margin: 0;
  font-size: 28px;
  color: var(--look-accent);
}

/* The tools keep to the right, beside the title or, when they do not fit there, below it. */
.header .header-tools {
  flex: 1 1 auto;
  justify-content: flex-end;
}

.header-group {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px 16px;
}

/* A long name wraps, anywhere if it must, to stay within a phone's screen; "· Switch profile" stays whole. */
.profile-button {
  max-width: 100%;
  overflow-wrap: anywhere;
  text-align: right;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--look-text);
  cursor: pointer;
}

.profile-button .switch {
  white-space: nowrap;
  font-weight: 400;
  color: var(--look-muted);
}

.profile-button:hover .switch,
.profile-button:focus-visible .switch {
  color: var(--look-accent);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 24px 0 8px;
}

.load-button {
  position: relative;
  padding: 8px 20px;
  border: var(--look-control-border);
  border-radius: 6px;
  background: var(--look-surface);
  color: var(--look-text);
  cursor: pointer;
}

.load-button:focus-within {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

.add-button {
  position: relative;
  padding: 8px 20px;
  border: 1px solid var(--look-accent);
  border-radius: 6px;
  background: var(--look-accent-fill);
  font-weight: 600;
  color: var(--look-accent);
  cursor: pointer;
}

.add-button.busy {
  opacity: 0.6;
  cursor: default;
}

.add-button:focus-within {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: inherit;
}

.hint,
.empty {
  color: var(--look-muted);
}

/* Square cards, as many to a row as the width holds: two on a phone. Dense, so that the cards after
   the open one fill its row, the panel coming below. */
.games {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr));
  grid-auto-flow: dense;
  gap: 16px;
  margin: 16px 0 24px;
  padding: 0;
  list-style: none;
}

.game-card {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  padding: 0;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-surface);
  font: inherit;
  text-align: left;
  color: var(--look-text);
  cursor: pointer;
}

.game-card:hover {
  border-color: var(--look-accent);
}

.game-card:focus-visible {
  outline: 3px solid var(--look-focus);
  outline-offset: 2px;
}

.game-card.open {
  border-color: var(--look-accent);
  box-shadow: 0 0 0 2px var(--look-accent);
}

/* The cover across the card's top, square-cornered within it; the name below it fills the square. */
.game-card .card-cover {
  flex: none;
  border-radius: 0;
}

.game-card .card-cover.placeholder {
  font-size: 40px;
}

/* The name and release on two lines at most, a long name cut short: the panel gives it whole. */
.card-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 8px 28px 8px 10px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.card-name .release {
  font-size: 13px;
}

/* A disclosure's arrow in the bottom corner, turned up while the panel is open. */
.game-card::after {
  content: '';
  position: absolute;
  right: 12px;
  bottom: 14px;
  width: 6px;
  height: 6px;
  border-right: 2px solid var(--look-muted);
  border-bottom: 2px solid var(--look-muted);
  transform: rotate(45deg);
}

.game-card.open::after {
  bottom: 10px;
  border-color: var(--look-accent);
  transform: rotate(225deg);
}

.game {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  border: var(--look-border-width) var(--look-border-style) var(--look-accent);
  border-radius: 8px;
  background: var(--look-surface);
}

@media (min-width: 640px) {
  .game {
    grid-template-columns: 240px minmax(0, 1fr);
  }
}

.details h3 {
  margin: 0;
  font-size: 22px;
}

.release {
  font-size: 15px;
  font-weight: 400;
  color: var(--look-muted);
}

.description {
  margin: 4px 0 0;
  white-space: pre-line;
  color: var(--look-text-soft);
}

.chapters {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--look-muted);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 12px;
}

.confirmation p {
  margin: 12px 0 0;
}

.erase {
  margin-top: 40px;
}

.section-title {
  margin: 32px 0 0;
  font-size: 22px;
}

.shelf .hint {
  margin: 4px 0 0;
}

.samples {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: 16px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.in-library {
  font-weight: 600;
  color: var(--look-success);
}

.credits {
  margin: 12px 0 0;
  padding: 12px;
  border-radius: 6px;
  background: var(--look-ground);
  font-size: 14px;
  white-space: pre-line;
  color: var(--look-text-soft);
}

.message {
  color: var(--look-success);
}

.error {
  color: var(--look-error);
}
</style>
