<script setup lang="ts">
import { AppLookButton, LanguageSelect, useMessages, type LanguageChoice } from '@cyberdeck/stage'
import { computed } from 'vue'
import { useDatajackMessages } from '../i18n/messages'
import { pinMessages } from '../i18n/pinMessages'
import LockIcon from '../profiles/LockIcon.vue'

/** The library's title, with Datajack's language, settings, look and the profile's PIN, and the profile to switch from. */
defineProps<{ profileName: string; hasPin: boolean }>()
const languageChoice = defineModel<LanguageChoice>('languageChoice', { required: true })
const emit = defineEmits<{ settings: []; pin: []; switchProfile: [] }>()

const messages = useDatajackMessages()
const text = computed(() => messages.value.library)
const pinText = useMessages(pinMessages)
</script>

<template>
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
                    @click="emit('pin')"
                >
                    <template v-if="hasPin"><LockIcon /> {{ pinText.pin }}</template>
                    <template v-else>{{ pinText.addPin }}</template>
                </button>
            </div>
            <button
                class="profile-button"
                @click="emit('switchProfile')"
            >{{ profileName }} <span class="switch">· {{ text.switchProfile }}</span></button>
        </div>
    </header>
</template>

<style scoped>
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
</style>
