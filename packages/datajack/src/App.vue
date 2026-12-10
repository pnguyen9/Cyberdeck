<script setup lang="ts">
import { emptyProgress, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
import {
  AUTOSAVE_SLOT,
  browserAuthorStyles,
  browserPictureDecoder,
  browserPixelReader,
  createAnimatedPictures,
  browserPlayerPage,
  createBrowserAppPage,
  createBrowserAudio,
  createBrowserClock,
  createBrowserSaveFiles,
  createBrowserScheduler,
  createBrowserStagePictures,
  createSampleLoader,
  createSpriteFeet,
  createStorageSettingsStore,
  currentDate,
  defaultPlayerSettings,
  LESS_MOTION,
  localeOfChoice,
  MapView,
  nextBrowserFrame,
  PlayerView,
  providePictureSurroundings,
  providePlayerSurroundings,
  randomSeed,
  provideApp,
  provideLocale,
  removeSplash,
  SettingsScreen,
  useKeyboardLayout,
  useSystemLessMotion,
  wantsLessMotion,
  type PlayerSettings,
} from '@cyberdeck/stage'
import { computed, nextTick, onMounted, provide, ref, shallowRef, watch, watchEffect } from 'vue'
import { appMessages } from './i18n/appMessages'
import { createLanguageChoice } from './i18n/languageChoice'
import { createDesktopLibraryStorage } from './library/desktopLibraryStorage'
import { GameLibrary } from './library/gameLibrary'
import { createIndexedDbLibraryStorage } from './platform/indexedDbLibraryStorage'
import { createSampleRecord } from './library/sampleShelf'
import { providePageTime } from './pageTime'
import { findDesktopBridge } from './platform/desktopBridge'
import { browserProfileFileLinks } from './platform/browserProfileFileLinks'
import GalleryView from './library/GalleryView.vue'
import LibraryView from './library/LibraryView.vue'
import { createDesktopProfileStore } from './profiles/desktopProfileStore'
import { createProfileTransfer } from './profiles/profileFile'
import { ASIDE_SUFFIX, DEVICE_LOOK_KEY, gameSettingsKey, lookKey, settingsKey } from './profiles/profileKeys'
import { createProfileLocks } from './profiles/profileLocks'
import { createBrowserProfileStore, type Profile, type ProfileStore } from './profiles/profileStore'
import ProfilesView from './profiles/ProfilesView.vue'
import LandscapeOffer from './play/LandscapeOffer.vue'

const desktop = findDesktopBridge()
const page = createBrowserAppPage(desktop !== undefined)
/** The player's keyboard, which the default keys of every profile's settings follow. */
const keyboardLayout = useKeyboardLayout()
/** The system's time, which the PINs' waits are kept in, and the timers of the screens. */
const now = () => currentDate().getTime()
const scheduler = createBrowserScheduler()
providePageTime({ now, scheduler, nextFrame: nextBrowserFrame })
providePictureSurroundings({
  pictures: createAnimatedPictures(scheduler, browserPictureDecoder),
  feet: createSpriteFeet(browserPixelReader),
  scheduler,
  stagePictures: createBrowserStagePictures(),
})
providePlayerSurroundings({
  scheduler,
  clock: createBrowserClock(),
  now: currentDate,
  audio: createBrowserAudio(),
  saveFiles: createBrowserSaveFiles(),
  authorStyles: browserAuthorStyles,
  newSeed: randomSeed,
  page: browserPlayerPage,
})
const loadSample = createSampleLoader(document, scheduler)
/** Null while the player picks or creates a profile. */
const profile = shallowRef<Profile | null>(null)
/**
 * Every screen below speaks the profile's language, the game's settings included. The profiles
 * screen speaks the last language chosen.
 */
const languageChoice = createLanguageChoice(() => window.localStorage, () => profile.value?.id ?? null)
const locale = computed(() => localeOfChoice(languageChoice.value, page.system.languages))
provideLocale(locale)
watchEffect(() => {
  document.documentElement.lang = locale.value
})
const text = computed(() => appMessages[locale.value])
/**
 * What the application provides to every screen:
 * - the version and how the page runs, for the library and the profiles;
 * - the service worker of the web build;
 * - Datajack's own look, never a game's. Each profile has its own look, and a profile that never
 *   chose one takes the device's. The profiles screen shows the last look chosen.
 */
provideApp({
  name: 'Datajack',
  page,
  scheduler,
  aboutLinks: 'downloads',
  keepSafe: { en: appMessages.en.keepSafe, fr: appMessages.fr.keepSafe },
  lookKeys: () => profile.value === null ? [DEVICE_LOOK_KEY] : [lookKey(profile.value.id), DEVICE_LOOK_KEY],
})
const profileStore: ProfileStore = desktop === undefined
  ? createBrowserProfileStore(() => window.localStorage, () => crypto.randomUUID(), () => currentDate().toISOString())
  : createDesktopProfileStore(desktop)
/** The PINs of profiles, kept in the browser (Electron's page too) beside their settings. */
const locks = createProfileLocks(() => window.localStorage, { now })
/** The profile played last, when its PIN must be entered before it opens again. */
const entering = ref<string | null>(null)
/** What the samples' shelf installed in each profile's library. */
const sampleRecord = createSampleRecord(() => window.localStorage)
/** The game unfolded in each profile's library, kept while Datajack runs. */
const openGameByProfile = new Map<string, string>()
const libraryStorage = desktop === undefined ? createIndexedDbLibraryStorage() : createDesktopLibraryStorage(desktop, location.origin)
/**
 * Each profile has its own library. The profiles listed receive the games installed before profiles
 * had their own libraries, and the shelf's record of the samples among them.
 */
const library = new GameLibrary(libraryStorage, {
  knownProfiles: async () => (await profileStore.list()).profiles.map(listed => listed.id),
  adopted: profileIds => sampleRecord.adoptEarlier(profileIds),
})
/** Profiles to files and back, with their games, saves and what the page keeps for them. */
const transfer = createProfileTransfer({ store: profileStore, library, locks, storage: () => window.localStorage, now: currentDate })
const isLoading = ref(true)
const saveStore = computed(() => profile.value === null ? null : profileStore.saveStore(profile.value.id))
/** Each profile has its own settings, kept in the browser (Electron's page too). */
const settingsStore = computed(() =>
  profile.value === null
    ? null
    : createStorageSettingsStore(() => window.localStorage, settingsKey(profile.value.id), () => keyboardLayout.value),
)
const settings = shallowRef<PlayerSettings>(defaultPlayerSettings(keyboardLayout.value))
watch(settingsStore, store => {
  settings.value = store?.read() ?? defaultPlayerSettings(keyboardLayout.value)
}, { immediate: true })
watch(settings, value => settingsStore.value?.write(value))

/**
 * A game's own settings, when the player gave it some, kept beside the profile's. They are kept
 * `aside` while the game uses the profile's settings.
 */
function gameSettingsStore(gameId: string, aside = false) {
  return profile.value === null
    ? null
    : createStorageSettingsStore(
      () => window.localStorage,
      gameSettingsKey(profile.value.id, gameId) + (aside ? ASIDE_SUFFIX : ''),
      () => keyboardLayout.value,
    )
}
/** The game played or whose settings are open, and its own settings: null while it uses the profile's. */
const gameSettingsOf = shallowRef<{ gameId: string; gameName: string; own: PlayerSettings | null } | null>(null)
function loadGameSettings(gameId: string, gameName: string) {
  const store = gameSettingsStore(gameId)
  gameSettingsOf.value = { gameId, gameName, own: store?.has() === true ? store.read() : null }
}
/** What the game plays with: its own settings, or the profile's. */
const gameSettings = computed(() => gameSettingsOf.value?.own ?? settings.value)
function changeGameSettings(value: PlayerSettings) {
  const shown = gameSettingsOf.value
  if (shown?.own != null) {
    gameSettingsOf.value = { ...shown, own: value }
    gameSettingsStore(shown.gameId)?.write(value)
  } else {
    settings.value = value
  }
}
/**
 * A game given its own settings for the first time starts from the profile's. Going back to the
 * profile's sets its own aside, so choosing its own again brings them back.
 */
function chooseOwnSettings(isOwn: boolean) {
  const shown = gameSettingsOf.value
  const store = shown === null ? null : gameSettingsStore(shown.gameId)
  const aside = shown === null ? null : gameSettingsStore(shown.gameId, true)
  if (shown === null || store === null || aside === null) {
    return
  }
  if (isOwn && shown.own === null) {
    const own = aside.has() ? aside.read() : settings.value
    store.write(own)
    aside.remove()
    gameSettingsOf.value = { ...shown, own }
  } else if (!isOwn && shown.own !== null) {
    aside.write(shown.own)
    store.remove()
    gameSettingsOf.value = { ...shown, own: null }
  }
}
/** The settings of one game, opened from its card. */
const gameSettingsShown = ref(false)
function showGameSettings(gameId: string, gameName: string) {
  loadGameSettings(gameId, gameName)
  gameSettingsShown.value = true
}
/** `newGame` counts the new games started from an end screen: each one plays in a fresh player, as from the library. */
const playing = shallowRef<{ story: PlayableStory; resumeFrom: SaveData | null; fromMap?: true; newGame?: number } | null>(null)
function startNewGame() {
  if (playing.value !== null) {
    playing.value = { story: playing.value.story, resumeFrom: null, newGame: (playing.value.newGame ?? 0) + 1 }
  }
}
watch(playing, current => {
  if (current !== null) {
    loadGameSettings(current.story.project.id, current.story.project.name)
  }
})
/** The map of a game, and whether closing it returns to the game or to the library. */
const mapShown = shallowRef<{ story: PlayableStory; progress: ProgressData; returnTo: 'game' | 'library' } | null>(null)

async function showMap(story: PlayableStory, returnTo: 'game' | 'library') {
  const progress = await saveStore.value?.readProgress(story.project.id) ?? null
  playing.value = null
  // From the library, no game was playing: the map takes this game's settings, as the game would.
  loadGameSettings(story.project.id, story.project.name)
  mapShown.value = { story, progress: progress ?? emptyProgress(story), returnTo }
}

/** Back to the game resumes its autosave, where the player left it to look at the map. */
async function closeMap() {
  const shown = mapShown.value
  mapShown.value = null
  if (shown?.returnTo === 'game') {
    playing.value = { story: shown.story, resumeFrom: await saveStore.value?.read(shown.story.project.id, AUTOSAVE_SLOT) ?? null }
  }
}

/** The player's settings, opened from the library, outside any game. */
const settingsShown = ref(false)

/** A game's gallery, with what this profile has seen of it, and its motion as the game plays it. */
const galleryShown = shallowRef<{ story: PlayableStory; progress: ProgressData; settings: PlayerSettings } | null>(null)

async function showGallery(story: PlayableStory) {
  const ownStore = gameSettingsStore(story.project.id)
  const gameOwn = ownStore?.has() === true ? ownStore.read() : null
  galleryShown.value = {
    story,
    progress: await saveStore.value?.readProgress(story.project.id) ?? emptyProgress(story),
    settings: gameOwn ?? settings.value,
  }
}
/** Animated pictures outside a game, in its gallery, move as the player chose for it. */
const systemLessMotion = useSystemLessMotion(page.mediaQueries)
provide(LESS_MOTION, computed(() => wantsLessMotion((galleryShown.value?.settings ?? settings.value).motion, systemLessMotion.value)))

/** Playing from a point of the map starts a new path from there. The autosave follows it. */
function playFrom(save: SaveData) {
  const shown = mapShown.value
  mapShown.value = null
  if (shown !== null) {
    playing.value = { story: shown.story, resumeFrom: save, fromMap: true }
  }
}

/**
 * The application's screens drawn at the interface size the player chose. `--interface-scale` keeps
 * them to the window's height.
 */
const zoomed = (scale: number) => ({ zoom: scale, '--interface-scale': scale })

/** Whether the game is the screen shown, rather than its map, its settings or a gallery over it. */
const isGameShown = computed(() =>
  profile.value !== null
    && playing.value !== null
    && mapShown.value === null
    && !settingsShown.value
    && !gameSettingsShown.value
    && galleryShown.value === null,
)

/** The games whose player said *Not now* to turning the device, until Datajack is closed. */
const landscapeDismissedFor = ref(new Set<string>())
function dismissLandscape(gameId: string) {
  landscapeDismissedFor.value = new Set([...landscapeDismissedFor.value, gameId])
}

/** Leaving a profile means nobody is playing: the next start shows the profiles screen, not that profile. */
function switchProfile() {
  profile.value = null
  void profileStore.use(null).catch(() => undefined)
}

/**
 * The profile played last opens directly, unless it has a PIN, which is asked first. After *Switch
 * profile*, no profile was left open, and the profiles screen shows.
 */
onMounted(async () => {
  try {
    const list = await profileStore.list()
    // Before any profile can be made, so that a new profile starts with an empty library.
    await library.adoptEarlierGames().catch(() => undefined)
    const last = list.profiles.find(candidate => candidate.id === list.lastUsedId) ?? null
    // A profile with a PIN never opens without it: the profiles screen asks it first.
    if (last !== null && locks.isLocked(last.id)) {
      entering.value = last.id
    } else {
      profile.value = last
    }
  } finally {
    isLoading.value = false
    // The splash screen stays until the first screen is drawn under it.
    await nextTick()
    removeSplash()
  }
})
</script>

<template>
  <template v-if="!isLoading">
    <ProfilesView
      v-if="profile === null || saveStore === null"
      v-model:language-choice="languageChoice"
      :store="profileStore"
      :locks="locks"
      :transfer="transfer"
      :file-links="browserProfileFileLinks"
      :entering="entering"
      @chosen="chosen => { entering = null; profile = chosen }"
    />
    <MapView
      v-else-if="mapShown !== null"
      :story="mapShown.story"
      :progress="mapShown.progress"
      :close-label="mapShown.returnTo === 'game' ? text.game : text.library"
      :close-inputs="gameSettings.bindings.map"
      :shows-keys="gameSettings.showKeys"
      :style="zoomed(gameSettings.interfaceScale)"
      @play="playFrom"
      @close="closeMap"
    />
    <SettingsScreen
      v-else-if="settingsShown"
      v-model="settings"
      v-model:language-choice="languageChoice"
      @close="settingsShown = false"
    />
    <SettingsScreen
      v-else-if="gameSettingsShown && gameSettingsOf !== null"
      v-model:language-choice="languageChoice"
      :model-value="gameSettings"
      :scope="{ gameName: gameSettingsOf.gameName, isOwn: gameSettingsOf.own !== null }"
      @update:model-value="changeGameSettings"
      @scope="chooseOwnSettings"
      @close="gameSettingsShown = false"
    />
    <GalleryView
      v-else-if="galleryShown !== null"
      :story="galleryShown.story"
      :progress="galleryShown.progress"
      :shows-keys="galleryShown.settings.showKeys"
      :style="zoomed(galleryShown.settings.interfaceScale)"
      @close="galleryShown = null"
    />
    <PlayerView
      v-else-if="playing !== null"
      :key="playing.newGame ?? 0"
      v-model:language-choice="languageChoice"
      :story="playing.story"
      :save-store="saveStore"
      :settings="gameSettings"
      :resume-from="playing.resumeFrom"
      :resumes-from-map="playing.fromMap === true"
      :has-own-settings="gameSettingsOf?.own != null"
      :leave-label="text.library"
      can-open-map
      @update:settings="changeGameSettings"
      @own-settings="chooseOwnSettings"
      @leave="playing = null"
      @map="showMap(playing.story, 'game')"
      @new-game="startNewGame"
    />
    <LibraryView
      v-else
      v-model:language-choice="languageChoice"
      :library="library"
      :save-store="saveStore"
      :profile="profile"
      :locks="locks"
      :open-games="openGameByProfile"
      :sample-record="sampleRecord"
      :load-sample="loadSample"
      :style="zoomed(settings.interfaceScale)"
      @play="(story, resumeFrom) => playing = { story, resumeFrom }"
      @map="story => showMap(story, 'library')"
      @gallery="showGallery"
      @settings="settingsShown = true"
      @game-settings="showGameSettings"
      @switch-profile="switchProfile"
    />
    <!-- On a phone or a tablet, asked over the game itself, until the player says *Not now* for that game. -->
    <LandscapeOffer
      v-if="isGameShown && playing !== null"
      :is-dismissed="landscapeDismissedFor.has(playing.story.project.id)"
      @dismiss="dismissLandscape(playing.story.project.id)"
    />
  </template>
</template>
