<script setup lang="ts">
import { useMessages } from '../i18n/locale'
import { settingsMessages } from '../i18n/settingsMessages'
import { useProvidedSettingsPanel } from '../settings/useSettingsPanel'
import SettingCheck from './SettingCheck.vue'
import SettingChoices from './SettingChoices.vue'

/** The accessibility settings: sizes, font, contrast, reading aloud, time, captions, keys, name plates and motion. */
const text = useMessages(settingsMessages)
const {
    settings,
    update,
    choices,
    textSizeHelp,
    canReadAloud,
    readAloudHelp,
    showsKeyPositionsHint,
    resetAccessibility,
} = useProvidedSettingsPanel()
</script>

<template>
    <div class="setting">
        <span class="setting-name">{{ text.interfaceSize }}</span>
        <SettingChoices
            :label="text.interfaceSize"
            :choices="choices.interfaceScale"
            :chosen="settings.interfaceScale"
            @choose="update({ interfaceScale: $event })"
        />
        <span class="setting-value">{{ text.interfaceSizeHelp }}</span>
    </div>
    <div class="setting">
        <span class="setting-name">{{ text.textSize }}</span>
        <SettingChoices
            :label="text.textSize"
            :choices="choices.textScale"
            :chosen="settings.textScale"
            @choose="update({ textScale: $event })"
        />
        <span class="setting-value">{{ textSizeHelp }}</span>
    </div>
    <SettingCheck
        :label="text.readableFont"
        :checked="settings.readableFont"
        @change="update({ readableFont: $event })"
    />
    <SettingCheck
        :label="text.strongContrast"
        :checked="settings.strongContrast"
        @change="update({ strongContrast: $event })"
    />
    <SettingCheck
        :label="text.readAloud"
        :checked="settings.readAloud"
        :disabled="!canReadAloud"
        @change="update({ readAloud: $event })"
    />
    <p class="setting-value hint">{{ readAloudHelp }}</p>
    <SettingCheck
        :label="text.untimedChoices"
        :checked="settings.untimedChoices"
        @change="update({ untimedChoices: $event })"
    />
    <SettingCheck
        :label="text.captions"
        :checked="settings.captions"
        @change="update({ captions: $event })"
    />
    <SettingCheck
        :label="text.showKeys"
        :checked="settings.showKeys"
        @change="update({ showKeys: $event })"
    />
    <p
        v-if="showsKeyPositionsHint"
        class="setting-value hint"
    >{{ text.keyPositions }}</p>
    <div class="setting">
        <span class="setting-name">{{ text.namePlate }}</span>
        <SettingChoices
            :label="text.namePlate"
            :choices="choices.namePlateMotion"
            :chosen="settings.namePlateMotion"
            @choose="update({ namePlateMotion: $event })"
        />
        <SettingChoices
            v-if="settings.namePlateMotion === 'fixed'"
            :label="text.namePlatePlace"
            :choices="choices.namePlatePlace"
            :chosen="settings.namePlatePlace"
            @choose="update({ namePlatePlace: $event })"
        />
    </div>
    <div class="setting">
        <span class="setting-name">{{ text.motion }}</span>
        <SettingChoices
            :label="text.motion"
            :choices="choices.motion"
            :chosen="settings.motion"
            @choose="update({ motion: $event })"
        />
        <span class="setting-value">{{ text.motionHelp }}</span>
    </div>
    <p class="setting-value">{{ text.accessibilityHelp }}</p>
    <button
        class="wide-button"
        @click="resetAccessibility"
    >{{ text.defaultAccessibility }}</button>
</template>

<style scoped>
.hint {
  margin: -14px 0 0 36px;
  font-size: 20px;
}
</style>
