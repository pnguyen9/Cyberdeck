<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { LanguageChoice } from '../i18n/locale'
import type { PlayerSettings } from '../settings/playerSettings'
import SettingsPanel from './SettingsPanel.vue'
import { useFilledStage, useFullscreen } from './stageWindow'

/** The player's settings on a screen of their own, outside any game: drawn at a game's scale, on a stage stretched to fill the window. */
const settings = defineModel<PlayerSettings>({ required: true })
const languageChoice = defineModel<LanguageChoice | undefined>('languageChoice')
/** `scope`: the settings of one game, opened from its card, which may use the profile's or its own. */
defineProps<{ scope?: { gameName: string; isOwn: boolean } | null }>()
const emit = defineEmits<{ close: []; scope: [isOwn: boolean] }>()

const viewport = useTemplateRef<HTMLElement>('viewport')
const stage = useFilledStage(viewport)
const { isFullscreen, toggleFullscreen } = useFullscreen()

/** Escape closes, as in a game; while the panel waits for a key to give, it takes Escape first. */
function onKeyDown(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <div ref="viewport" class="settings-screen">
    <div class="stage" :style="{ width: `${stage.width}px`, height: `${stage.height}px`, transform: `translate(-50%, -50%) scale(${stage.scale})` }">
      <SettingsPanel
        v-model="settings"
        v-model:language-choice="languageChoice"
        :is-fullscreen="isFullscreen"
        :scope="scope ?? null"
        @scope="isOwn => emit('scope', isOwn)"
        @close="emit('close')"
        @toggle-fullscreen="toggleFullscreen"
      />
    </div>
  </div>
</template>

<style scoped>
.settings-screen {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #05070c;
  color-scheme: dark;
  --scrollbar-thumb: rgb(var(--stage-cyan));
}

.stage {
  position: absolute;
  top: 50%;
  left: 50%;
}
</style>
