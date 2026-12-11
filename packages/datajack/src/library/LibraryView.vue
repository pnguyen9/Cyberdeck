<script setup lang="ts">
import type { PlayableStory, SaveData } from '@cyberdeck/core'
import {
    AboutApp,
    NewVersionBar,
    SampleNotLoadedNote,
    SampleCard,
    renderedElements,
    useAboutApp,
    useLocale,
    useMessages,
    usePlayerSurroundings,
    type LanguageChoice,
    type SampleLoader,
    type SaveStore,
} from '@cyberdeck/stage'
import { onMounted, ref, useTemplateRef } from 'vue'
import { describeError } from '../i18n/errorMessages'
import { libraryMessages } from '../i18n/libraryMessages'
import { usePageTime } from '../pageTime'
import { createBrowserLibraryScreen, followLinkTo } from '../platform/browserLibraryScreen'
import { usePinAsk } from '../profiles/pinAsk'
import PinDialog from '../profiles/PinDialog.vue'
import type { ProfileLocks } from '../profiles/profileLocks'
import type { Profile } from '../profiles/profileStore'
import { builtInSamples } from './builtInSamples'
import type { GameLibrary, LibraryEntry } from './gameLibrary'
import LibraryGameGrid from './LibraryGameGrid.vue'
import LibraryGamePanel from './LibraryGamePanel.vue'
import LibraryHeader from './LibraryHeader.vue'
import LibraryQuestion from './LibraryQuestion.vue'
import SectionTitle from './SectionTitle.vue'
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
/** A profile with a PIN asks for it again before its saves or progress are erased, and before its PIN is changed. */
const { asked: pinAsked, withPin, managePin, pinDone, pinClosed } = usePinAsk(props.locks)
/** Whether this profile has a PIN, for the header's button: read again whenever the dialog sets, changes or removes it. */
const hasPin = ref(props.locks.isLocked(props.profile.id))
const errorText = (error: unknown) => describeError(error, locale.value)

const gameGrid = useTemplateRef<InstanceType<typeof LibraryGameGrid>>('gameGrid')
/** One panel at most is open. */
const gamePanel = useTemplateRef<InstanceType<typeof LibraryGamePanel>>('gamePanel')
const reportElements = renderedElements()
const screen = createBrowserLibraryScreen({
    gameList: () => gameGrid.value?.list() ?? null,
    card: gameId => gameGrid.value?.cardButton(gameId),
    cancel: () => gamePanel.value?.cancelButton(),
    asking: action => gamePanel.value?.askingButton(action),
    sampleReport: sampleId => reportElements.get(sampleId),
})

const games = useLibraryGames({
    library: () => props.library,
    saveStore: () => props.saveStore,
    profileId: () => props.profile.id,
    locale: () => locale.value,
    messages: () => text.value,
    describeError: errorText,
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
const { progressByGame, cards, isLoaded, isInstalling, confirming, isConfirmingErase, statusText, problemText } = games
const { pickLanguage, play, show, startOver, ask, eraseGameData, askEraseAll, eraseAll } = games
const panel = useLibraryPanel({ games, profileId: () => props.profile.id, openGames: props.openGames, screen })
const { openIndex, selectedIndex, shownCredits } = panel
const { select, toggleGame, moveBetweenCards, cancelQuestion, foldPanel, remove, toggleCredits } = panel
const sampleShelf = useSampleShelf({
    samples: builtInSamples,
    entries: games.entries,
    library: () => props.library,
    record: props.sampleRecord,
    loadSample: props.loadSample,
    profileId: () => props.profile.id,
    about: useAboutApp(),
    messages: () => text.value,
    describeError: errorText,
    refresh: games.refresh,
    screen,
})
const { shelf, loadingSampleId, shownReport: sampleReport, add: addSample } = sampleShelf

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
    followLinkTo(event, games.progressFileUrl(entry.id))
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
            {{ text.noGames.before }}<code>.zip</code>{{ text.noGames.after }}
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
                    ref="gamePanel"
                    :card="card"
                    :question="confirming?.gameId === card.entry.id ? confirming.action : null"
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
                    @settings="emit('gameSettings', card.entry.id, card.entry.name)"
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
            <LibraryQuestion
                v-else
                :question="text.confirmErase"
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
            </LibraryQuestion>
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
