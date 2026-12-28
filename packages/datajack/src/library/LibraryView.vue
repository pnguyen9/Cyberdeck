<script setup lang="ts">
import type { PlayableStory, SaveData } from '@cyberdeck/core'
import {
    AboutApp,
    NewVersionBar,
    SampleNotLoadedNote,
    SampleCard,
    StyledMessage,
    code,
    renderedElements,
    styledMessage,
    useAboutApp,
    useLocale,
    usePlayerSurroundings,
    type LanguageChoice,
    type SampleLoader,
    type SaveStore,
} from '@cyberdeck/stage'
import { computed, onMounted, useTemplateRef } from 'vue'
import ConfirmationQuestion from '../components/ConfirmationQuestion.vue'
import { describeError } from '../i18n/errorSentences'
import { useDatajackSection } from '../i18n/messages'
import { usePageTime } from '../ports/pageTime'
import PinDialog from '../profiles/PinDialog.vue'
import type { ProfileLocks } from '../model/profileLocks'
import type { Profile } from '../model/profileStore'
import type { GameLibrary, LibraryEntry } from '../model/gameLibrary'
import { SAVE_FILE_EXTENSION } from '../../shared/saveFiles'
import { GAME_FILE_EXTENSION } from './libraryCards'
import GamesFolderSection from './GamesFolderSection.vue'
import LibraryGameGrid from './LibraryGameGrid.vue'
import LibraryGamePanel from './LibraryGamePanel.vue'
import LibraryHeader from './LibraryHeader.vue'
import { useLibrarySurroundings } from './librarySurroundings'
import SectionTitle from './SectionTitle.vue'
import { useLibraryScreen } from './useLibraryScreen'
import type { OpenGameMemory } from './openGameMemory'
import type { SampleRecord } from '../model/sampleShelf'
import type { GameSettingsAsked } from '../model/gameSettingsAsked'
import type { GameOwnSettings } from '../model/gameOwnSettings'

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
    openGames: OpenGameMemory
    sampleRecord: SampleRecord
    /** Which games have settings of their own, their language among them. */
    ownSettings: GameOwnSettings
    loadSample: SampleLoader
}>()
const languageChoice = defineModel<LanguageChoice>('languageChoice', { required: true })
const emit = defineEmits<{
    play: [story: PlayableStory, resumeFrom: SaveData | null]
    map: [story: PlayableStory]
    gallery: [story: PlayableStory]
    settings: []
    gameSettings: [game: GameSettingsAsked]
    switchProfile: []
}>()

const locale = useLocale()
const text = useDatajackSection('library')
const pinText = useDatajackSection('pin')
/** The hint under the add buttons and the empty library's sentence, each file extension shown as code. */
const dropHint = computed(() => styledMessage(text.value.dropHint, { game: code(GAME_FILE_EXTENSION), save: code(SAVE_FILE_EXTENSION) }))
const noGames = computed(() => styledMessage(text.value.noGames, { extension: code(GAME_FILE_EXTENSION) }))
const errorText = (error: unknown) => describeError(error, locale.value)

const gameGrid = useTemplateRef<InstanceType<typeof LibraryGameGrid>>('gameGrid')
/** One panel at most is open. */
const gamePanel = useTemplateRef<InstanceType<typeof LibraryGamePanel>>('gamePanel')
const reportElements = renderedElements(HTMLElement)
const { libraryScreen, pageFiles, samples, gamesFolder } = useLibrarySurroundings()
const screen = libraryScreen({
    gameList: () => gameGrid.value?.list() ?? null,
    card: gameId => gameGrid.value?.cardButton(gameId),
    cancel: () => gamePanel.value?.cancelButton(),
    asking: action => gamePanel.value?.askingButton(action),
    sampleReport: sampleId => reportElements.get(sampleId),
})

const { status, questions, games, files, folderGames, pin, panel, sampleShelf, pinAsked, pinDone, pinClosed } = useLibraryScreen({
    library: () => props.library,
    saveStore: () => props.saveStore,
    profile: () => props.profile,
    locks: props.locks,
    locale: () => locale.value,
    messages: () => text.value,
    pinMessages: () => pinText.value,
    describeError: errorText,
    play: (story, resumeFrom) => emit('play', story, resumeFrom),
    showMap: story => emit('map', story),
    showGallery: story => emit('gallery', story),
    files: usePlayerSurroundings().saveFiles,
    scheduler: usePageTime().scheduler,
    openGames: props.openGames,
    samples,
    sampleRecord: props.sampleRecord,
    ownSettings: props.ownSettings,
    loadSample: props.loadSample,
    about: useAboutApp(),
    screen,
    gamesFolder,
})
const { statusText, problemText } = status
const { isConfirmingErase, ask, askEraseAll } = questions
const { progressByGame, cards, isLoaded, pickLanguage, settingsAsked, play, show, startOver, eraseGameData, eraseAll } = games
const { isInstalling, addGameLabel, isDraggingOver, dragOver, drop } = files
const { hasPin, choosePin } = pin
const { openIndex, selectedIndex, shownCredits, panelText } = panel
const { select, toggleGame, moveBetweenCards, cancelQuestion, foldPanel, remove, toggleCredits } = panel
const { shelf, loadingSampleId, shownReport: sampleReport, add: addSample } = sampleShelf

onMounted(() => {
    void panel.start()
    // Each time a profile opens its library, the games folders are looked through for what it does not have yet.
    void folderGames?.look(false)
})

function installChosen(event: Event) {
    void files.install(pageFiles.picked(event))
}

function loadChosenSave(event: Event) {
    void files.loadSave(pageFiles.picked(event)[0])
}

/** The progress of a game as a file, made as the link is followed: the link then downloads it. */
function prepareProgressFile(event: MouseEvent, entry: LibraryEntry) {
    pageFiles.followLink(event, files.progressFileUrl(entry.id))
}
</script>

<template>
    <main
        class="app-screen library"
        :class="{ dragging: isDraggingOver }"
        @dragover.prevent="dragOver(true)"
        @dragleave.self="dragOver(false)"
        @drop.prevent="event => drop(pageFiles.dropped(event))"
    >
        <NewVersionBar />
        <LibraryHeader
            v-model:language-choice="languageChoice"
            :profile-name="profile.name"
            :has-pin="hasPin"
            @settings="emit('settings')"
            @pin="choosePin"
            @switch-profile="emit('switchProfile')"
        />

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
                    @change="installChosen"
                >
                {{ addGameLabel }}
            </label>
            <label class="load-button">
                <input
                    class="file-input"
                    type="file"
                    accept=".json,application/json"
                    @change="loadChosenSave"
                >
                {{ text.loadSave }}
            </label>
            <StyledMessage
                class="hint"
                v-bind="dropHint"
            />
        </div>
        <GamesFolderSection
            v-if="folderGames !== null"
            :look-label="folderGames.lookLabel.value"
            :is-looking="folderGames.isLooking.value"
            :trash-question="folderGames.trashQuestion.value"
            :removed-games="folderGames.removedGames.value"
            @look="folderGames.look(true)"
            @open="folderGames.openFolder"
            @trash="folderGames.trashFiles"
            @keep="folderGames.keepFiles"
            @install-again="folderGames.installAgain"
        />
        <p
            v-if="statusText !== null"
            class="message"
            role="status"
        >{{ statusText }}</p>
        <p
            v-if="problemText !== null"
            class="error"
            role="alert"
        >{{ problemText }}</p>

        <p
            v-if="isLoaded && cards.length === 0"
            class="empty"
        >
            <StyledMessage v-bind="noGames" />
        </p>

        <LibraryGameGrid
            v-if="cards.length > 0"
            ref="gameGrid"
            :cards="cards"
            :open-index="openIndex"
            :selected-index="selectedIndex"
            @toggle="toggleGame"
            @select="select"
            @move="moveBetweenCards"
            @fold="foldPanel"
        >
            <template #panel="{ card }">
                <LibraryGamePanel
                    v-if="panelText !== null"
                    ref="gamePanel"
                    :card="card"
                    :panel-text="panelText"
                    :has-progress="progressByGame.has(card.entry.id)"
                    :credits-shown="shownCredits === card.entry.id"
                    @pick-language="code => pickLanguage(card.entry, code)"
                    @play="resumeFrom => play(card.entry, resumeFrom)"
                    @start-over="overAutosave => startOver(card.entry, overAutosave)"
                    @show="view => show(card.entry, view)"
                    @ask="action => ask(card.entry.id, action)"
                    @cancel="cancelQuestion"
                    @remove="remove(card.entry)"
                    @erase="erased => eraseGameData(card.entry, erased)"
                    @toggle-credits="toggleCredits(card.entry.id)"
                    @progress-file="event => prepareProgressFile(event, card.entry)"
                    @settings="emit('gameSettings', settingsAsked(card.entry))"
                />
            </template>
        </LibraryGameGrid>

        <section
            class="shelf"
            aria-labelledby="samples-title"
        >
            <SectionTitle id="samples-title">{{ text.samples }}</SectionTitle>
            <p class="hint">{{ text.samplesIntro }}</p>
            <ul class="samples">
                <SampleCard
                    v-for="{ sample, state, buttonLabel } in shelf"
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
                        {{ buttonLabel }}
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
            <ConfirmationQuestion
                v-else
                :question="text.confirmErase"
                :cancel-label="text.cancel"
                @cancel="askEraseAll(false)"
            >
                <button
                    class="button danger"
                    @click="eraseAll(false)"
                >{{ text.eraseGames }}</button>
                <button
                    class="button danger"
                    @click="eraseAll(true)"
                >{{ text.eraseGamesAndSaves }}</button>
            </ConfirmationQuestion>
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

.erase {
  margin-top: 40px;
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

.message {
  color: var(--look-success);
}

.error {
  color: var(--look-error);
}
</style>
