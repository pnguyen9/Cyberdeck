<script setup lang="ts">
import { computed, onScopeDispose, useTemplateRef } from 'vue'
import type { LanguageChoice } from '../i18n/locale'
import type { PlayerSettings } from '../settings/playerSettings'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import SettingsPanel from './SettingsPanel.vue'
import { useFilledStage, useFullscreen } from '../player/stageWindow'

/** The player's settings on a screen of their own, outside any game: drawn at a game's scale, on a stage stretched to fill the window. */
const settings = defineModel<PlayerSettings>({ required: true })
const languageChoice = defineModel<LanguageChoice | undefined>('languageChoice')

/** `scope`: the settings of one game, opened from its card, which may use the profile's or its own. */
defineProps<{ scope?: { gameName: string; isOwn: boolean } | null }>()
const emit = defineEmits<{ close: []; scope: [isOwn: boolean] }>()

const viewport = useTemplateRef<HTMLElement>('viewport')
const stage = useFilledStage(viewport)
const { isFullscreen, toggleFullscreen } = useFullscreen()
/** Drawn at the interface's size, as in a game: a stage that much smaller, drawn that much larger. */
const interfaceScale = computed(() => settings.value.interfaceScale)

/** Escape closes, as in a game. While the panel waits for a key to give, it takes Escape first. */
const stopListening = usePlayerSurroundings().page.listenToInputs({
    pressKey: press => {
        if (press.code === 'Escape') {
            emit('close')
        }
        return false
    },
    pressButton: () => false,
    releaseButton: () => false,
})

onScopeDispose(stopListening)
</script>

<template>
    <div
        ref="viewport"
        class="settings-screen"
    >
        <div
            class="stage"
            :style="{
                width: `${stage.width / interfaceScale}px`,
                height: `${stage.height / interfaceScale}px`,
                transform: `translate(-50%, -50%) scale(${stage.scale * interfaceScale})`,
            }"
        >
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
