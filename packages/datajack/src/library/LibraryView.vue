<script setup lang="ts">
import type { PlayableStory, SaveData } from '@cyberdeck/core'
import {
    AboutApp,
    AppLookButton,
    NewVersionBar,
    SampleNotLoadedNote,
    LanguageSelect,
    SampleCard,
    isHosted,
    renderedElements,
    useAboutApp,
    useLocale,
    useMessages,
    usePlayerSurroundings,
    type LanguageChoice,
    type SampleLoader,
    type SaveStore,
} from '@cyberdeck/stage'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { describeError } from '../i18n/errorMessages'
import { describeLibraryProblem, describeLibraryStatus, describeSampleReport, libraryMessages } from '../i18n/libraryMessages'
import { pinMessages } from '../i18n/pinMessages'
import { usePageTime } from '../pageTime'
import { usePinAsk } from '../profiles/pinAsk'
import LockIcon from '../profiles/LockIcon.vue'
import PinDialog from '../profiles/PinDialog.vue'
import type { ProfileLocks } from '../profiles/profileLocks'
import type { Profile } from '../profiles/profileStore'
import GameCover from './GameCover.vue'
import { builtInSamples, installSample } from './builtInSamples'
import type { GameLibrary, LibraryEntry } from './gameLibrary'
import type { LibraryScreen } from './libraryScreen'
import { useLibraryGames } from './useLibraryGames'
import { useLibraryPanel } from './useLibraryPanel'
import type { SampleRecord } from './sampleShelf'
import { useSampleShelf } from './useSampleShelf'

/**
 * `openGames`: the game unfolded in each profile's library, kept while Datajack runs, so that coming
 * back from playing it finds its panel still open and its card focused. `sampleRecord`: what the
 * shelf installed.
 */
const props = defineProps<{
    library: GameLibrary
    saveStore: SaveStore
    profile: Pick<Profile, 'id' | 'name'>
    locks: ProfileLocks
    openGames: Map<string, string>
    sampleRecord: SampleRecord
    loadSample: SampleLoader
}>()
const languageChoice = defineModel<LanguageChoice>('languageChoice', { required: true })
const emit = defineEmits<{
    play: [story: PlayableStory, resumeFrom: SaveData | null]
    map: [story: PlayableStory]
    gallery: [story: PlayableStory]
    settings: []
    gameSettings: [gameId: string, gameName: string]
    switchProfile: []
}>()

const isDraggingOver = ref(false)
const locale = useLocale()
const text = useMessages(libraryMessages)
const pinText = useMessages(pinMessages)
/** A profile with a PIN asks for it again before its saves or progress are erased, and before its PIN is changed. */
const { asked: pinAsked, withPin, managePin, pinDone, pinClosed } = usePinAsk(props.locks)
/** Whether this profile has a PIN, for the header's button: read again whenever the dialog sets, changes or removes it. */
const hasPin = ref(props.locks.isLocked(props.profile.id))
const errorText = (error: unknown) => describeError(error, locale.value)
const about = useAboutApp()

const gameList = useTemplateRef<HTMLElement>('gameList')
const cardButtons = useTemplateRef<HTMLElement[]>('cardButtons')
/** In the grid's loop, a list: one question at most is asked. */
const cancelButtons = useTemplateRef<HTMLElement[]>('cancelButtons')
/** The open panel's buttons that ask a question, by the question. One panel at most is open. */
const askingButtons = renderedElements()
const reportElements = renderedElements()
const screen: LibraryScreen = {
    focusCard: gameId => cardButtons.value?.find(button => button.dataset.gameId === gameId)?.focus(),
    focusCancel: () => cancelButtons.value?.[0]?.focus(),
    focusAsking: action => askingButtons.get(action)?.focus(),
    focusSampleReport: sampleId => reportElements.get(sampleId)?.focus(),
    columnCount() {
        const list = gameList.value

        return list === null ? 1 : Math.max(getComputedStyle(list).gridTemplateColumns.split(' ').filter(track => track !== '').length, 1)
    },
}

const games = useLibraryGames({
    library: () => props.library,
    saveStore: () => props.saveStore,
    profileId: () => props.profile.id,
    locale: () => locale.value,
    withPin: action => withPin(props.profile, 'confirm', action),
    play: (story, resumeFrom) => emit('play', story, resumeFrom),
    show: (story, view) => {
        if (view === 'map') {
            emit('map', story)
        } else {
            emit('gallery', story)
        }
    },
    files: usePlayerSurroundings().saveFiles,
    scheduler: usePageTime().scheduler,
})
const { entries, progressByGame, cards, isLoaded, isInstalling, confirming, isConfirmingErase } = games
const { pickLanguage, play, show, startOver, ask, eraseGameData, askEraseAll, eraseAll } = games
const panel = useLibraryPanel({ games, profileId: () => props.profile.id, openGames: props.openGames, screen })
const { openIndex, selectedIndex, shownCredits } = panel
const { select, toggleGame, moveBetweenCards, cancelQuestion, foldPanel, remove, toggleCredits } = panel
const sampleShelf = useSampleShelf({
    samples: builtInSamples,
    entries,
    install: sample => installSample(props.library, props.sampleRecord, props.loadSample, sample, props.profile.id),
    installed: () => props.sampleRecord.read(props.profile.id),
    newVersion: {
        isOnHost: () => about !== null && isHosted(about.howItRuns),
        check() {
            if (about !== null) {
                about.recheckNewVersion()
            }
        },
    },
    refresh: games.refresh,
    screen,
})
const { shelf, loadingSampleId, add: addSample } = sampleShelf

const { status, problem } = games
const message = computed(() => status.value === null ? null : describeLibraryStatus(status.value, text.value))
const errorMessage = computed(() => problem.value === null ? null : describeLibraryProblem(problem.value, text.value, errorText))
const sampleReport = computed(() => {
    const report = sampleShelf.report.value

    return report === null ? null : {
        sampleId: report.sampleId,
        text: describeSampleReport(report, text.value, errorText),
        isError: report.kind !== 'installed',
        notLoaded: report.kind === 'notLoaded',
    }
})

onMounted(panel.start)

function choosePin() {
    managePin(props.profile, said => {
        hasPin.value = props.locks.isLocked(props.profile.id)
        games.tell(said)
    })
}

/**
 * The games picked. The field is emptied, so that the same file picked again is read again, such as
 * a game removed then installed anew.
 */
function installChosen(input: HTMLInputElement) {
    const files = [...(input.files ?? [])]

    input.value = ''
    void games.install(files)
}

function onSaveChosen(input: HTMLInputElement) {
    void games.loadSave(input.files?.[0])
    // The same file chosen again is a new load.
    input.value = ''
}

function onDrop(event: DragEvent) {
    isDraggingOver.value = false
    games.drop([...(event.dataTransfer?.files ?? [])])
}

/** The progress of a game as a file, made as the link is followed: the link then downloads it. */
function prepareProgressFile(event: MouseEvent, entry: LibraryEntry) {
    const url = games.progressFileUrl(entry.id)

    if (url === null) {
        event.preventDefault()
        return
    }
    const link = event.currentTarget as HTMLAnchorElement

    link.href = url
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
                            @focus="select(card.entry.id)"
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
                                            @click="cancelQuestion"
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
                                            @click="cancelQuestion"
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
                                            @click="cancelQuestion"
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
                                    @click="show(card.entry, 'map')"
                                >{{ text.map }}</button>
                                <button
                                    v-if="card.entry.illustrationCount > 0"
                                    class="button"
                                    @click="show(card.entry, 'gallery')"
                                >{{ text.gallery }}</button>
                                <button
                                    v-if="card.entry.credits !== ''"
                                    class="link-button"
                                    @click="toggleCredits(card.entry.id)"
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
                                    @click="ask(card.entry.id, 'erase')"
                                >{{ text.eraseGameData }}</button>
                                <button
                                    :ref="element => askingButtons.keep('remove', element)"
                                    class="link-button"
                                    @click="ask(card.entry.id, 'remove')"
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
                @click="askEraseAll(true)"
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
                        @click="askEraseAll(false)"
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

/* A long name wraps, anywhere if it must, to stay within a phone's screen. "· Switch profile" stays whole. */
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

/* The cover across the card's top, square-cornered within it. The name below it fills the square. */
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
