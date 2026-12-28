<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { describeInput as describeInputIn, type InputBinding } from '../input/bindings'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale, type LanguageChoice } from '../i18n/locale'
import type { PlayerSettings } from '../settings/playerSettings'
import { provideSettingsPanel, SETTINGS_CATEGORIES, useSettingsPanel } from '../settings/useSettingsPanel'
import { useKeyName } from '../input/useKeyName'
import { useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import SettingsAccessibility from './SettingsAccessibility.vue'
import SettingsControls from './SettingsControls.vue'
import type { GameLanguageMenu } from '../settings/gameLanguage'
import SettingsGeneral from './SettingsGeneral.vue'
import { useStageMessages } from '../i18n/messages'

/**
 * The player's settings, one category at a time:
 * - text speed, volumes, the menu's buttons, full screen and language;
 * - accessibility;
 * - the inputs of each action.
 */
const settings = defineModel<PlayerSettings>({ required: true })
/** The language of the application, offered when it is given: an application may choose it elsewhere. */
const languageChoice = defineModel<LanguageChoice | undefined>('languageChoice')

/**
 * `scope`: settings shown for one game, which may use the profile's or its own. `gameLanguage`: the language menu of
 * that game, in place of the application's.
 */
defineProps<{ isFullscreen: boolean; scope?: { gameName: string; isOwn: boolean } | null; gameLanguage?: GameLanguageMenu | null }>()
const emit = defineEmits<{ close: []; toggleFullscreen: []; scope: [isOwn: boolean]; gameLanguage: [code: string] }>()

const locale = useLocale()
const keyboardLayout = useKeyboardLayout()
const messages = useStageMessages()
const escapeKey = useKeyName('Escape')
const surroundings = usePlayerSurroundings()
const { category, chooseCategory, categoryLabel, notice, pressKey } = provideSettingsPanel(useSettingsPanel({
    settings,
    text: () => messages.value.settings,
    layout: () => keyboardLayout.value,
    describeInput: (input: InputBinding) => describeInputIn(input, locale.value, keyboardLayout.value),
    page: surroundings.page,
    canReadAloud: surroundings.audio.canSpeak(),
}))

/**
 * The category shown takes the focus, so that the arrow keys scroll it from the start. Tab goes on to
 * its settings.
 */
const categoryArea = useTemplateRef<HTMLElement>('categoryArea')

useDialogFocus(() => categoryArea.value)
</script>

<template>
    <div
        class="overlay"
        role="dialog"
        :aria-label="messages.settings.settings"
        @click.stop
        @wheel.stop
        @contextmenu.stop.prevent
        @keydown="event => applyKeyUse(event, pressKey(event.code))"
    >
        <header class="overlay-header">
            <h2>{{ messages.settings.settings }}</h2>
            <button
                class="close-button"
                @click="emit('close')"
            >{{ messages.settings.close }} <kbd v-if="settings.showKeys">{{ escapeKey }}</kbd></button>
        </header>

        <div
            v-if="scope != null"
            class="scope"
            role="radiogroup"
            :aria-label="messages.settings.scopeOf({ gameName: scope.gameName })"
        >
            <span>{{ messages.settings.scopeOf({ gameName: scope.gameName }) }}</span>
            <label><input
                type="radio"
                :checked="!scope.isOwn"
                @change="emit('scope', false)"
            > {{ messages.settings.profileSettings }}</label>
            <label><input
                type="radio"
                :checked="scope.isOwn"
                @change="emit('scope', true)"
            > {{ messages.settings.ownSettings }}</label>
        </div>

        <nav
            class="categories"
            :aria-label="messages.settings.settings"
        >
            <button
                v-for="name in SETTINGS_CATEGORIES"
                :key="name"
                class="category-button"
                :class="{ active: category === name }"
                :aria-pressed="category === name"
                @click="chooseCategory(name)"
            >
                {{ messages.settings.categories[name] }}
            </button>
        </nav>

        <!-- One area per category, so that each opens scrolled to its top. -->
        <section
            :key="category"
            ref="categoryArea"
            class="category panel-focus"
            :class="category === 'controls' ? 'keys' : 'general'"
            tabindex="0"
            :aria-label="categoryLabel"
        >
            <SettingsGeneral
                v-if="category === 'general'"
                v-model:language-choice="languageChoice"
                :is-fullscreen="isFullscreen"
                :game-language="gameLanguage ?? null"
                @game-language="code => emit('gameLanguage', code)"
                @toggle-fullscreen="emit('toggleFullscreen')"
            />
            <SettingsAccessibility v-else-if="category === 'accessibility'" />
            <SettingsControls v-else />
        </section>
        <p
            class="notice"
            role="status"
        >{{ notice }}</p>
    </div>
</template>

<style scoped>
/* The parts drawing the categories share the look of their settings and buttons, given here through `:deep`. */

.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: 48px 120px;
  /* Its heading clear of the leave button over the stage's top left corner. */
  padding-top: max(48px, var(--leave-button-clearance, 0px));
  background: rgb(5 7 12 / 0.94);
  font: 24px/1.3 system-ui, sans-serif;
  color: #e6e9ef;
  cursor: default;
}

.overlay-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 28px;
}

h2 {
  margin: 0;
  font: 600 48px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.close-button,
:deep(.wide-button),
:deep(.add) {
  padding: 10px 24px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  font: 24px/1.2 system-ui, sans-serif;
  color: #9eeaff;
  cursor: pointer;
}

kbd {
  margin-left: 8px;
  font: inherit;
  opacity: 0.6;
}

.scope {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  align-items: center;
  margin: -8px 0 28px;
  font: 26px/1.3 system-ui, sans-serif;
  color: #dfe6f0;
}

.scope label {
  display: flex;
  gap: 10px;
  align-items: center;
}

.scope input {
  width: 22px;
  height: 22px;
}

.categories {
  display: flex;
  gap: 12px;
  margin-bottom: 32px;
}

.category-button,
:deep(.choice-button) {
  padding: 10px 28px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 8px;
  background: transparent;
  font: 24px/1.2 system-ui, sans-serif;
  color: #a3acbb;
  cursor: pointer;
}

.category-button.active,
:deep(.choice-button.active) {
  border-color: rgb(120 220 255 / 0.8);
  background: #0e2a36;
  color: #9eeaff;
}

.category {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 22px;
  min-height: 0;
  /* A category taller than the screen scrolls. The space around keeps focus rings from being cut. */
  overflow-y: auto;
  overscroll-behavior: contain;
  /* The scrolling area reaches the screen's right edge, so a finger anywhere right of the settings scrolls them. */
  margin-right: -116px;
  padding: 4px 132px 24px 4px;
}

.general > :deep(*) {
  max-width: 900px;
}

:deep(.setting) {
  display: grid;
  gap: 6px;
}

:deep(.setting-name) {
  font-weight: 600;
  color: #9eeaff;
}

:deep(.setting-value) {
  color: #a3acbb;
}

:deep(.wide-button) {
  align-self: flex-start;
}

.keys {
  gap: 10px;
}

:deep(.add) {
  padding: 6px 16px;
  font-size: 20px;
}

.notice {
  margin: auto 0 0;
  font-size: 22px;
  color: #a3acbb;
}
</style>
