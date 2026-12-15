<script setup lang="ts">
import { useMessages, type LanguageChoice } from '../i18n/locale'
import { settingsMessages } from '../i18n/settingsMessages'
import { AUTO_SPEED_RANGE, TEXT_SPEED_RANGE } from '../settings/playerSettings'
import { useProvidedSettingsPanel } from '../settings/useSettingsPanel'
import LanguageSelect from './LanguageSelect.vue'
import SettingCheck from './SettingCheck.vue'
import SettingChoices from './SettingChoices.vue'
import SettingRange from './SettingRange.vue'

/** The general settings: text speed, volumes, the menu's buttons, full screen and language. */
defineProps<{ isFullscreen: boolean }>()
/** The language of the application, offered when it is given. */
const languageChoice = defineModel<LanguageChoice | undefined>('languageChoice')
const emit = defineEmits<{ toggleFullscreen: [] }>()

const text = useMessages(settingsMessages)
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
    resetSpeedAndVolumes,
} = useProvidedSettingsPanel()
</script>

<template>
    <SettingRange
        :name="text.textSpeed"
        :label="text.charactersPerSecond"
        :min="TEXT_SPEED_RANGE.slowest"
        :max="TEXT_SPEED_RANGE.fastest"
        :value="textSpeed.value"
        :value-text="textSpeed.label"
        :disabled="isInstant"
        @change="update({ textSpeed: $event })"
    />
    <SettingCheck
        :label="text.showPagesAtOnce"
        :checked="isInstant"
        @change="setInstant"
    />
    <SettingRange
        :name="text.music"
        :label="text.musicVolume"
        :min="0"
        :max="100"
        :value="volumes.musicVolume.percent"
        :value-text="volumes.musicVolume.label"
        @change="setVolume('musicVolume', $event)"
    />
    <SettingRange
        :name="text.soundEffects"
        :label="text.soundEffectsVolume"
        :min="0"
        :max="100"
        :value="volumes.soundVolume.percent"
        :value-text="volumes.soundVolume.label"
        @change="setVolume('soundVolume', $event)"
    />
    <SettingRange
        :name="text.voices"
        :label="text.voicesVolume"
        :min="0"
        :max="100"
        :value="volumes.voiceVolume.percent"
        :value-text="volumes.voiceVolume.label"
        @change="setVolume('voiceVolume', $event)"
    />
    <SettingRange
        :name="text.autoSpeed"
        :label="text.autoSpeedLabel"
        :min="AUTO_SPEED_RANGE.slowest"
        :max="AUTO_SPEED_RANGE.fastest"
        :value="settings.autoSpeed"
        :value-text="autoSpeedLabel"
        @change="update({ autoSpeed: $event })"
    />
    <button
        class="wide-button"
        @click="resetSpeedAndVolumes"
    >{{ text.defaultSpeedAndVolumes }}</button>
    <div class="setting">
        <span class="setting-name">{{ text.menuButtons }}</span>
        <SettingChoices
            :label="text.menuButtons"
            :choices="choices.menuButtons"
            :chosen="settings.menuButtons"
            @choose="update({ menuButtons: $event })"
        />
        <span class="setting-value">{{ text.menuButtonsHelp[settings.menuButtons] }}</span>
    </div>
    <button
        class="wide-button"
        @click="emit('toggleFullscreen')"
    >{{ isFullscreen ? text.leaveFullscreen : text.fullscreen }}</button>
    <label
        v-if="languageChoice !== undefined"
        class="setting"
    >
        <span class="setting-name">{{ text.language }}</span>
        <LanguageSelect
            v-model="languageChoice"
            class="language"
        />
    </label>
</template>

<style scoped>
.language {
  align-self: flex-start;
}
</style>
