<script setup lang="ts">
import { AboutApp, NewVersionBar, LanguageSelect, useLocale, useMessages, type LanguageChoice } from '@cyberdeck/stage'
import { onMounted, useTemplateRef } from 'vue'
import { MAXIMUM_PROFILE_NAME_LENGTH } from '../../electron/profileNames'
import { describeError } from '../i18n/errorMessages'
import { pinMessages } from '../i18n/pinMessages'
import { profileMessages } from '../i18n/profileMessages'
import { usePageTime } from '../pageTime'
import { createBrowserProfilesScreen } from '../platform/browserProfilesScreen'
import LockIcon from './LockIcon.vue'
import NameAndFolderFields from './NameAndFolderFields.vue'
import PinDialog from './PinDialog.vue'
import type { ProfileTransfer } from './profileFile'
import type { ProfileLocks } from './profileLocks'
import type { Profile, ProfileStore } from './profileStore'
import { useProfilesScreen, type ProfileFileLinks } from './useProfilesScreen'

/**
 * `entering`: the profile Datajack opened last, which asks for its PIN before opening again.
 * `fileLinks`: the addresses an exported profile file is saved from.
 */
const props = defineProps<{
    store: ProfileStore
    locks: ProfileLocks
    transfer: ProfileTransfer
    fileLinks: ProfileFileLinks
    entering?: string | null
}>()
const emit = defineEmits<{ chosen: [profile: Profile] }>()
const languageChoice = defineModel<LanguageChoice>('languageChoice', { required: true })
const locale = useLocale()
const text = useMessages(profileMessages)
const pinText = useMessages(pinMessages)
const newFields = useTemplateRef('newFields')
/** The link saving the file, in the list's loop: one file at most is offered. */
const saveLinks = useTemplateRef<HTMLElement[]>('saveLink')

const profiles = useProfilesScreen({
    store: props.store,
    locks: props.locks,
    transfer: props.transfer,
    entering: props.entering ?? null,
    locale: () => locale.value,
    messages: () => text.value,
    describeError: error => describeError(error, locale.value),
    chosen: profile => emit('chosen', profile),
    screen: createBrowserProfilesScreen({ newName: () => newFields.value, saveLink: () => saveLinks.value?.[0] }),
    fileLinks: props.fileLinks,
    nextFrame: usePageTime().nextFrame,
})
const { pinAsked, pinDone, pinClosed, isLoaded, rows, hasProfiles, newProfile, newProfileTitle, newProfileHint } = profiles
const { renaming, removingId, exported, exportReady, importing, isImporting, imported, importQuestion, errorMessage, message } = profiles
const { choose, create, startRename, cancelRename, confirmRename, changeFolder, exportProfile, closeExport } = profiles
const { importFile, cancelImport, confirmImport, askRemove, cancelRemove, confirmRemove } = profiles
const { name: newName, folder: newFolder, defaultFolder: newDefaultFolder } = newProfile
const { name: importName, folder: importFolder, defaultFolder: importDefaultFolder } = imported

onMounted(profiles.load)
</script>

<template>
    <main
        v-if="isLoaded"
        class="app-screen profiles"
    >
        <NewVersionBar />
        <header class="profiles-header">
            <h1>Datajack</h1>
            <div class="header-tools">
                <label class="language-field">
                    <span>{{ text.language }}</span>
                    <LanguageSelect v-model="languageChoice" />
                </label>
            </div>
        </header>

        <template v-if="hasProfiles">
            <h2>{{ text.whoIsPlaying }}</h2>
            <ul class="profile-list">
                <li
                    v-for="{ profile, isLastUsed, isLocked, removeQuestion } in rows"
                    :key="profile.id"
                    class="profile"
                    :class="{ 'last-used': isLastUsed }"
                >
                    <form
                        v-if="renaming?.id === profile.id"
                        class="inline-form"
                        @submit.prevent="confirmRename"
                    >
                        <input
                            v-model="renaming.name"
                            class="text-input"
                            :maxlength="MAXIMUM_PROFILE_NAME_LENGTH"
                            :aria-label="text.newName"
                            autocomplete="off"
                        >
                        <button
                            class="button primary"
                            type="submit"
                        >{{ text.rename }}</button>
                        <button
                            class="button"
                            type="button"
                            @click="cancelRename"
                        >{{ text.cancel }}</button>
                    </form>

                    <div
                        v-else-if="removingId === profile.id"
                        class="confirmation"
                    >
                        <p>{{ removeQuestion }}</p>
                        <div class="actions">
                            <button
                                class="button danger"
                                @click="confirmRemove(profile)"
                            >{{ text.remove }}</button>
                            <button
                                class="button"
                                @click="cancelRemove"
                            >{{ text.cancel }}</button>
                        </div>
                    </div>

                    <template v-else>
                        <button
                            class="play-profile"
                            @click="choose(profile)"
                        >
                            <span class="profile-name">{{ profile.name }}</span>
                            <span
                                v-if="profile.saveFolder !== null"
                                class="folder"
                            >{{ profile.saveFolder }}</span>
                            <span
                                v-if="isLocked"
                                class="locked"
                            ><LockIcon /> {{ pinText.lockedBadge }}</span>
                        </button>
                        <div class="actions">
                            <button
                                class="link-button"
                                @click="startRename(profile)"
                            >{{ text.rename }}</button>
                            <button
                                v-if="store.choosesSaveFolder"
                                class="link-button"
                                @click="changeFolder(profile)"
                            >{{ text.changeSaveFolder }}</button>
                            <button
                                class="link-button"
                                @click="exportProfile(profile)"
                            >{{ text.export }}</button>
                            <button
                                class="link-button"
                                @click="askRemove(profile)"
                            >{{ text.remove }}</button>
                        </div>
                        <div
                            v-if="exported?.profileId === profile.id"
                            class="export-panel"
                        >
                            <p
                                v-if="exported.url === null"
                                role="status"
                            >{{ text.exporting }}</p>
                            <template v-else>
                                <p role="status">{{ exportReady }}</p>
                                <p class="hint">{{ text.notEncrypted }}</p>
                                <div class="export-actions">
                                    <a
                                        ref="saveLink"
                                        class="button primary download"
                                        :href="exported.url"
                                        :download="exported.fileName"
                                    >{{ text.saveProfileFile }}</a>
                                    <button
                                        class="button"
                                        @click="closeExport"
                                    >{{ text.close }}</button>
                                </div>
                            </template>
                        </div>
                    </template>
                </li>
            </ul>
        </template>

        <form
            class="new-profile"
            @submit.prevent="create"
        >
            <h2>{{ newProfileTitle }}</h2>
            <p
                v-if="newProfileHint !== null"
                class="hint"
            >{{ newProfileHint }}</p>
            <NameAndFolderFields
                ref="newFields"
                v-model:name="newName"
                v-model:folder="newFolder"
                :chooses-save-folder="store.choosesSaveFolder"
                :default-folder="newDefaultFolder"
                @pick-folder="newProfile.pickFolder"
            />
            <button
                class="button primary"
                type="submit"
                :disabled="newName.trim() === ''"
            >{{ text.createAndPlay }}</button>
        </form>

        <section class="import-profile">
            <h2>{{ text.importProfile }}</h2>
            <template v-if="importing === null">
                <p class="hint">{{ text.importHint }}</p>
                <!-- The field leaves while the file is read: the same file picked again is read again. -->
                <label class="button import-button">
                    <input
                        class="file-input"
                        type="file"
                        accept=".zip,application/zip"
                        @change="importFile(($event.target as HTMLInputElement).files?.[0])"
                    >
                    {{ text.chooseProfileFile }}
                </label>
            </template>
            <p
                v-else-if="importing.step === 'reading'"
                role="status"
            >{{ text.reading }}</p>
            <form
                v-else-if="importQuestion !== null"
                class="import-form"
                @submit.prevent="confirmImport"
            >
                <p>{{ importQuestion.holds }}</p>
                <p
                    v-if="importQuestion.takenNote !== null"
                    class="hint"
                >{{ importQuestion.takenNote }}</p>
                <NameAndFolderFields
                    v-model:name="importName"
                    v-model:folder="importFolder"
                    :chooses-save-folder="store.choosesSaveFolder"
                    :default-folder="importDefaultFolder"
                    @pick-folder="imported.pickFolder"
                />
                <div class="import-actions">
                    <button
                        class="button primary"
                        type="submit"
                        :disabled="importName.trim() === '' || isImporting"
                    >{{ importQuestion.confirmLabel }}</button>
                    <button
                        class="button"
                        type="button"
                        :disabled="isImporting"
                        @click="cancelImport"
                    >{{ text.cancel }}</button>
                </div>
            </form>
        </section>

        <p
            v-if="errorMessage !== null"
            class="error"
            role="alert"
        >{{ errorMessage }}</p>
        <p
            v-if="message !== null"
            class="message"
            role="status"
        >{{ message }}</p>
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
.profiles {
  max-width: 640px;
  padding: 48px 16px;
}

.profiles-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px 16px;
  margin: 0 0 32px;
}

h1 {
  margin: 0;
  font-size: 28px;
  color: var(--look-accent);
}

h2 {
  margin: 0 0 12px;
  font-size: 20px;
}

.profile-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0 0 40px;
  padding: 0;
  list-style: none;
}

.profile {
  padding: 12px 16px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-surface);
}

.profile.last-used {
  border-color: var(--look-accent);
}

.play-profile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.profile-name {
  font-size: 20px;
  font-weight: 600;
}

.play-profile:hover .profile-name,
.play-profile:focus-visible .profile-name {
  color: var(--look-accent);
}

.locked {
  font-size: 13px;
  color: var(--look-muted);
}

.folder,
.profiles :deep(.folder-path) {
  font: 13px/1.4 ui-monospace, monospace;
  color: var(--look-muted);
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: 8px;
}

.confirmation p {
  margin: 0;
}

.export-panel {
  margin-top: 12px;
  padding-top: 12px;
  border-top: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
}

.export-panel p {
  margin: 0 0 8px;
}

.export-actions,
.import-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.download {
  text-decoration: none;
}

.import-profile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  margin-top: 40px;
}

.import-profile h2 {
  margin: 0;
}

.import-profile .hint {
  margin: 0;
}

.import-form {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.import-button {
  position: relative;
}

.import-button:focus-within {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.new-profile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}

.hint {
  margin: -4px 0 0;
  color: var(--look-soft);
}

.profiles :deep(.field) {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.profiles :deep(.field > span) {
  font-size: 14px;
  color: var(--look-soft);
}

.profiles :deep(.folder-choice) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.inline-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.profiles :deep(.text-input) {
  box-sizing: border-box;
  width: 100%;
  max-width: 360px;
  padding: 8px 10px;
  border: var(--look-control-border);
  border-radius: 6px;
  background: var(--look-ground);
  font: inherit;
  color: inherit;
}

.inline-form .text-input {
  flex: 1 1 200px;
}

.error {
  color: var(--look-error);
}

.message {
  color: var(--look-success);
}
</style>
