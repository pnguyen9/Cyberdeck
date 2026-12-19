<script setup lang="ts">
import { useProvidedSettingsPanel } from '../settings/useSettingsPanel'
import SettingCheck from './SettingCheck.vue'
import SettingChoices from './SettingChoices.vue'
import { useStageMessages } from '../i18n/messages'

/** The accessibility settings: sizes, font, contrast, reading aloud, time, captions, keys, the option picked last, name plates and motion. */
const messages = useStageMessages()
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
        <span class="setting-name">{{ messages.settings.interfaceSize }}</span>
        <SettingChoices
            :label="messages.settings.interfaceSize"
            :choices="choices.interfaceScale"
            :chosen="settings.interfaceScale"
            @choose="update({ interfaceScale: $event })"
        />
        <span class="setting-value">{{ messages.settings.interfaceSizeHelp }}</span>
    </div>
    <div class="setting">
        <span class="setting-name">{{ messages.settings.textSize }}</span>
        <SettingChoices
            :label="messages.settings.textSize"
            :choices="choices.textScale"
            :chosen="settings.textScale"
            @choose="update({ textScale: $event })"
        />
        <span class="setting-value">{{ textSizeHelp }}</span>
    </div>
    <SettingCheck
        :label="messages.settings.readableFont"
        :checked="settings.readableFont"
        @change="update({ readableFont: $event })"
    />
    <SettingCheck
        :label="messages.settings.strongContrast"
        :checked="settings.strongContrast"
        @change="update({ strongContrast: $event })"
    />
    <SettingCheck
        :label="messages.settings.readAloud"
        :checked="settings.readAloud"
        :disabled="!canReadAloud"
        @change="update({ readAloud: $event })"
    />
    <p class="setting-value hint">{{ readAloudHelp }}</p>
    <SettingCheck
        :label="messages.settings.untimedChoices"
        :checked="settings.untimedChoices"
        @change="update({ untimedChoices: $event })"
    />
    <SettingCheck
        :label="messages.settings.captions"
        :checked="settings.captions"
        @change="update({ captions: $event })"
    />
    <SettingCheck
        :label="messages.settings.showKeys"
        :checked="settings.showKeys"
        @change="update({ showKeys: $event })"
    />
    <p
        v-if="showsKeyPositionsHint"
        class="setting-value hint"
    >{{ messages.settings.keyPositions }}</p>
    <SettingCheck
        :label="messages.settings.rememberOption"
        :checked="settings.rememberOption"
        @change="update({ rememberOption: $event })"
    />
    <p class="setting-value hint">{{ messages.settings.rememberOptionHelp }}</p>
    <div class="setting">
        <span class="setting-name">{{ messages.settings.namePlate }}</span>
        <SettingChoices
            :label="messages.settings.namePlate"
            :choices="choices.namePlateMotion"
            :chosen="settings.namePlateMotion"
            @choose="update({ namePlateMotion: $event })"
        />
        <SettingChoices
            v-if="settings.namePlateMotion === 'fixed'"
            :label="messages.settings.namePlatePlace"
            :choices="choices.namePlatePlace"
            :chosen="settings.namePlatePlace"
            @choose="update({ namePlatePlace: $event })"
        />
    </div>
    <div class="setting">
        <span class="setting-name">{{ messages.settings.motion }}</span>
        <SettingChoices
            :label="messages.settings.motion"
            :choices="choices.motion"
            :chosen="settings.motion"
            @choose="update({ motion: $event })"
        />
        <span class="setting-value">{{ messages.settings.motionHelp }}</span>
    </div>
    <p class="setting-value">{{ messages.settings.accessibilityHelp }}</p>
    <button
        class="wide-button"
        @click="resetAccessibility"
    >{{ messages.settings.defaultAccessibility }}</button>
</template>

<style scoped>
.hint {
  margin: -14px 0 0 36px;
  font-size: 20px;
}
</style>
