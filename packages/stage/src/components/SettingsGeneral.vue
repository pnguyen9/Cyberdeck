<script setup lang="ts">
import { useId } from 'vue'
import { type LanguageChoice } from '../i18n/locale'
import type { GameLanguageMenu } from '../settings/gameLanguage'
import { AUTO_SPEED_RANGE, TEXT_SPEED_RANGE } from '../settings/playerSettings'
import { useProvidedSettingsPanel } from '../settings/useSettingsPanel'
import LanguageSelect from './LanguageSelect.vue'
import NamedLanguageSelect from './NamedLanguageSelect.vue'
import SettingCheck from './SettingCheck.vue'
import SettingChoices from './SettingChoices.vue'
import SettingRange from './SettingRange.vue'
import { useStageMessages } from '../i18n/messages'

/**
 * The general settings: text speed, volumes, the menu's buttons, full screen and language: the
 * application's, or that of the game whose settings these are, `gameLanguage`.
 */
defineProps<{ isFullscreen: boolean; gameLanguage: GameLanguageMenu | null }>()
/** The language of the application, offered when it is given. */
const languageChoice = defineModel<LanguageChoice | undefined>('languageChoice')
const emit = defineEmits<{ toggleFullscreen: []; gameLanguage: [code: string] }>()

const messages = useStageMessages()
const languageMenuId = useId()
const languageNoteId = useId()
const {
    settings,
    update,
    isInstant,
    setInstant,
    textSpeed,
    autoSpeedLabel,
    volumes,
    setVolume,
    choices,
    fullscreenLabel,
    resetSpeedAndVolumes,
} = useProvidedSettingsPanel()
</script>

<template>
    <SettingRange
        :name="messages.settings.textSpeed"
        :label="messages.settings.charactersPerSecond"
        :min="TEXT_SPEED_RANGE.slowest"
        :max="TEXT_SPEED_RANGE.fastest"
        :value="textSpeed.value"
        :value-text="textSpeed.label"
        :disabled="isInstant"
        @change="update({ textSpeed: $event })"
    />
    <SettingCheck
        :label="messages.settings.showPagesAtOnce"
        :checked="isInstant"
        @change="setInstant"
    />
    <SettingRange
        :name="messages.settings.music"
        :label="messages.settings.musicVolume"
        :min="0"
        :max="100"
        :value="volumes.musicVolume.percent"
        :value-text="volumes.musicVolume.label"
        @change="setVolume('musicVolume', $event)"
    />
    <SettingRange
        :name="messages.settings.soundEffects"
        :label="messages.settings.soundEffectsVolume"
        :min="0"
        :max="100"
        :value="volumes.soundVolume.percent"
        :value-text="volumes.soundVolume.label"
        @change="setVolume('soundVolume', $event)"
    />
    <SettingRange
        :name="messages.settings.voices"
        :label="messages.settings.voicesVolume"
        :min="0"
        :max="100"
        :value="volumes.voiceVolume.percent"
        :value-text="volumes.voiceVolume.label"
        @change="setVolume('voiceVolume', $event)"
    />
    <SettingRange
        :name="messages.settings.autoSpeed"
        :label="messages.settings.autoSpeedLabel"
        :min="AUTO_SPEED_RANGE.slowest"
        :max="AUTO_SPEED_RANGE.fastest"
        :value="settings.autoSpeed"
        :value-text="autoSpeedLabel"
        @change="update({ autoSpeed: $event })"
    />
    <button
        class="wide-button"
        @click="resetSpeedAndVolumes"
    >{{ messages.settings.defaultSpeedAndVolumes }}</button>
    <div class="setting">
        <span class="setting-name">{{ messages.settings.menuButtons }}</span>
        <SettingChoices
            :label="messages.settings.menuButtons"
            :choices="choices.menuButtons"
            :chosen="settings.menuButtons"
            @choose="update({ menuButtons: $event })"
        />
        <span class="setting-value">{{ messages.settings.menuButtonsHelp[settings.menuButtons] }}</span>
    </div>
    <button
        class="wide-button"
        @click="emit('toggleFullscreen')"
    >{{ fullscreenLabel(isFullscreen) }}</button>
    <div
        v-if="languageChoice !== undefined"
        class="setting"
    >
        <label
            class="setting-name"
            :for="languageMenuId"
        >{{ messages.settings.language }}</label>
        <LanguageSelect
            :id="languageMenuId"
            v-model="languageChoice"
            class="language"
        />
    </div>
    <div
        v-else-if="gameLanguage !== null"
        class="setting"
    >
        <label
            class="setting-name"
            :for="languageMenuId"
        >{{ messages.settings.gameLanguage }}</label>
        <NamedLanguageSelect
            :id="languageMenuId"
            class="language"
            :menu="gameLanguage"
            :aria-describedby="languageNoteId"
            @pick="code => emit('gameLanguage', code)"
        />
        <span
            :id="languageNoteId"
            class="setting-value language-note"
        >{{ messages.settings.gameLanguageFromNewGame }}</span>
    </div>
</template>

<style scoped>
.language {
  align-self: flex-start;
}
</style>
