<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { PLAYER_ACTIONS, describeInput as describeInputIn, type InputBinding } from '../input/bindings'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale, useMessages, type LanguageChoice } from '../i18n/locale'
import { settingsMessages } from '../i18n/settingsMessages'
import {
    AUTO_SPEED_RANGE,
    DEFAULT_CHOICES,
    drawnTextScale,
    INTERFACE_SCALES,
    MENU_BUTTONS,
    MOTION_CHOICES,
    NAME_PLATE_MOTIONS,
    NAME_PLATE_PLACES,
    TEXT_SCALES,
    TEXT_SPEED_RANGE,
    type PlayerSettings,
} from '../settings/playerSettings'
import { useRebinding } from '../settings/useRebinding'
import { keepScrollingKeys, useDialogFocus } from '../app/useDialogFocus'
import LanguageSelect from './LanguageSelect.vue'
import { usePlayerSurroundings } from '../player/playerSurroundings'

/**
 * The player's settings, one category at a time:
 * - text speed, volumes, full screen and language;
 * - accessibility;
 * - the inputs of each action.
 */
const settings = defineModel<PlayerSettings>({ required: true })
/** The language of the application, offered when it is given: an application may choose it elsewhere. */
const languageChoice = defineModel<LanguageChoice | undefined>('languageChoice')

/** `scope`: settings shown for one game, which may use the profile's or its own. */
defineProps<{ isFullscreen: boolean; scope?: { gameName: string; isOwn: boolean } | null }>()
const emit = defineEmits<{ close: []; toggleFullscreen: []; scope: [isOwn: boolean] }>()

const locale = useLocale()
const keyboardLayout = useKeyboardLayout()
const text = useMessages(settingsMessages)
const describeInput = (input: InputBinding) => describeInputIn(input, locale.value, keyboardLayout.value)

/** The size the text is drawn at, the larger of the interface's and its own, as the text size's hint says it. */
const textSizeHelp = computed(() => text.value.textSizeHelp(text.value.percent(Math.round(drawnTextScale(settings.value) * 100))))

const isInstant = () => settings.value.textSpeed === 0

const CATEGORIES = ['general', 'accessibility', 'controls'] as const
const category = ref<(typeof CATEGORIES)[number]>('general')
const surroundings = usePlayerSurroundings()
const canReadAloud = surroundings.audio.canSpeak()
const { listeningFor, notice, actionLabel, listen, remove, resetKeys } = useRebinding({
    bindings: () => settings.value.bindings,
    setBindings: bindings => update({ bindings }),
    layout: () => keyboardLayout.value,
    text: () => text.value,
    describeInput,
    page: surroundings.page,
})

function resetSpeedAndVolumes() {
    const { textSpeed, musicVolume, soundVolume, voiceVolume, autoSpeed } = DEFAULT_CHOICES

    update({ textSpeed, musicVolume, soundVolume, voiceVolume, autoSpeed })
}

function resetAccessibility() {
    const {
        interfaceScale,
        textScale,
        readableFont,
        strongContrast,
        readAloud,
        untimedChoices,
        captions,
        namePlateMotion,
        namePlatePlace,
        motion,
        showKeys,
    } = DEFAULT_CHOICES

    update({
        interfaceScale,
        textScale,
        readableFont,
        strongContrast,
        readAloud,
        untimedChoices,
        captions,
        namePlateMotion,
        namePlatePlace,
        motion,
        showKeys,
    })
}

function update(change: Partial<PlayerSettings>) {
    settings.value = { ...settings.value, ...change }
}

function setInstant(isOn: boolean) {
    update({ textSpeed: isOn ? 0 : DEFAULT_CHOICES.textSpeed })
}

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
        :aria-label="text.settings"
        @click.stop
        @wheel.stop
        @contextmenu.stop.prevent
        @keydown="keepScrollingKeys"
    >
        <header class="overlay-header">
            <h2>{{ text.settings }}</h2>
            <button
                class="close-button"
                @click="emit('close')"
            >{{ text.close }} <kbd v-if="settings.showKeys">{{ describeInput({ type: 'key', code: 'Escape' }) }}</kbd></button>
        </header>

        <div
            v-if="scope != null"
            class="scope"
            role="radiogroup"
            :aria-label="text.scopeOf(scope.gameName)"
        >
            <span>{{ text.scopeOf(scope.gameName) }}</span>
            <label><input
                type="radio"
                :checked="!scope.isOwn"
                @change="emit('scope', false)"
            > {{ text.profileSettings }}</label>
            <label><input
                type="radio"
                :checked="scope.isOwn"
                @change="emit('scope', true)"
            > {{ text.ownSettings }}</label>
        </div>

        <nav
            class="categories"
            :aria-label="text.settings"
        >
            <button
                v-for="name in CATEGORIES"
                :key="name"
                class="category-button"
                :class="{ active: category === name }"
                :aria-pressed="category === name"
                @click="category = name"
            >
                {{ text.categories[name] }}
            </button>
        </nav>

        <section
            v-if="category === 'general'"
            ref="categoryArea"
            class="category general panel-focus"
            tabindex="0"
            :aria-label="text.categories.general"
        >
            <label class="setting">
                <span class="setting-name">{{ text.textSpeed }}</span>
                <input
                    type="range"
                    :min="TEXT_SPEED_RANGE.slowest"
                    :max="TEXT_SPEED_RANGE.fastest"
                    :value="isInstant() ? TEXT_SPEED_RANGE.fastest : settings.textSpeed"
                    :disabled="isInstant()"
                    :aria-label="text.charactersPerSecond"
                    @input="update({ textSpeed: Number(($event.target as HTMLInputElement).value) })"
                >
                <span class="setting-value">{{ isInstant() ? text.instant : text.speed(settings.textSpeed) }}</span>
            </label>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="isInstant()"
                    @change="setInstant(($event.target as HTMLInputElement).checked)"
                >
                {{ text.showPagesAtOnce }}
            </label>
            <label class="setting">
                <span class="setting-name">{{ text.music }}</span>
                <input
                    type="range"
                    min="0"
                    max="100"
                    :value="Math.round(settings.musicVolume * 100)"
                    :aria-label="text.musicVolume"
                    @input="update({ musicVolume: Number(($event.target as HTMLInputElement).value) / 100 })"
                >
                <span class="setting-value">{{ text.percent(Math.round(settings.musicVolume * 100)) }}</span>
            </label>
            <label class="setting">
                <span class="setting-name">{{ text.soundEffects }}</span>
                <input
                    type="range"
                    min="0"
                    max="100"
                    :value="Math.round(settings.soundVolume * 100)"
                    :aria-label="text.soundEffectsVolume"
                    @input="update({ soundVolume: Number(($event.target as HTMLInputElement).value) / 100 })"
                >
                <span class="setting-value">{{ text.percent(Math.round(settings.soundVolume * 100)) }}</span>
            </label>
            <label class="setting">
                <span class="setting-name">{{ text.voices }}</span>
                <input
                    type="range"
                    min="0"
                    max="100"
                    :value="Math.round(settings.voiceVolume * 100)"
                    :aria-label="text.voicesVolume"
                    @input="update({ voiceVolume: Number(($event.target as HTMLInputElement).value) / 100 })"
                >
                <span class="setting-value">{{ text.percent(Math.round(settings.voiceVolume * 100)) }}</span>
            </label>
            <label class="setting">
                <span class="setting-name">{{ text.autoSpeed }}</span>
                <input
                    type="range"
                    :min="AUTO_SPEED_RANGE.slowest"
                    :max="AUTO_SPEED_RANGE.fastest"
                    :value="settings.autoSpeed"
                    :aria-label="text.autoSpeedLabel"
                    @input="update({ autoSpeed: Number(($event.target as HTMLInputElement).value) })"
                >
                <span class="setting-value">{{ text.speed(settings.autoSpeed) }} · {{ text.autoSpeedHelp }}</span>
            </label>
            <button
                class="wide-button"
                @click="resetSpeedAndVolumes"
            >{{ text.defaultSpeedAndVolumes }}</button>
            <div class="setting">
                <span class="setting-name">{{ text.menuButtons }}</span>
                <div
                    class="choices"
                    role="radiogroup"
                    :aria-label="text.menuButtons"
                >
                    <button
                        v-for="choice in MENU_BUTTONS"
                        :key="choice"
                        class="choice-button"
                        role="radio"
                        :class="{ active: settings.menuButtons === choice }"
                        :aria-checked="settings.menuButtons === choice"
                        @click="update({ menuButtons: choice })"
                    >
                        {{ text.menuButtonsChoices[choice] }}
                    </button>
                </div>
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
        </section>

        <section
            v-else-if="category === 'accessibility'"
            ref="categoryArea"
            class="category general panel-focus"
            tabindex="0"
            :aria-label="text.categories.accessibility"
        >
            <div class="setting">
                <span class="setting-name">{{ text.interfaceSize }}</span>
                <div
                    class="choices"
                    role="radiogroup"
                    :aria-label="text.interfaceSize"
                >
                    <button
                        v-for="scale in INTERFACE_SCALES"
                        :key="scale"
                        class="choice-button"
                        role="radio"
                        :class="{ active: settings.interfaceScale === scale }"
                        :aria-checked="settings.interfaceScale === scale"
                        @click="update({ interfaceScale: scale })"
                    >
                        {{ text.percent(scale * 100) }}
                    </button>
                </div>
                <span class="setting-value">{{ text.interfaceSizeHelp }}</span>
            </div>
            <div class="setting">
                <span class="setting-name">{{ text.textSize }}</span>
                <div
                    class="choices"
                    role="radiogroup"
                    :aria-label="text.textSize"
                >
                    <button
                        v-for="scale in TEXT_SCALES"
                        :key="scale"
                        class="choice-button"
                        role="radio"
                        :class="{ active: settings.textScale === scale }"
                        :aria-checked="settings.textScale === scale"
                        @click="update({ textScale: scale })"
                    >
                        {{ text.percent(scale * 100) }}
                    </button>
                </div>
                <span class="setting-value">{{ textSizeHelp }}</span>
            </div>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="settings.readableFont"
                    @change="update({ readableFont: ($event.target as HTMLInputElement).checked })"
                >
                {{ text.readableFont }}
            </label>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="settings.strongContrast"
                    @change="update({ strongContrast: ($event.target as HTMLInputElement).checked })"
                >
                {{ text.strongContrast }}
            </label>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="settings.readAloud"
                    :disabled="!canReadAloud"
                    @change="update({ readAloud: ($event.target as HTMLInputElement).checked })"
                >
                {{ text.readAloud }}
            </label>
            <p class="setting-value hint">{{ canReadAloud ? text.readAloudHelp : text.readAloudUnavailable }}</p>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="settings.untimedChoices"
                    @change="update({ untimedChoices: ($event.target as HTMLInputElement).checked })"
                >
                {{ text.untimedChoices }}
            </label>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="settings.captions"
                    @change="update({ captions: ($event.target as HTMLInputElement).checked })"
                >
                {{ text.captions }}
            </label>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="settings.showKeys"
                    @change="update({ showKeys: ($event.target as HTMLInputElement).checked })"
                >
                {{ text.showKeys }}
            </label>
            <p
                v-if="settings.showKeys && keyboardLayout === null"
                class="setting-value hint"
            >{{ text.keyPositions }}</p>
            <div class="setting">
                <span class="setting-name">{{ text.namePlate }}</span>
                <div
                    class="choices"
                    role="radiogroup"
                    :aria-label="text.namePlate"
                >
                    <button
                        v-for="motion in NAME_PLATE_MOTIONS"
                        :key="motion"
                        class="choice-button"
                        role="radio"
                        :class="{ active: settings.namePlateMotion === motion }"
                        :aria-checked="settings.namePlateMotion === motion"
                        @click="update({ namePlateMotion: motion })"
                    >
                        {{ text.namePlateMotions[motion] }}
                    </button>
                </div>
                <div
                    v-if="settings.namePlateMotion === 'fixed'"
                    class="choices"
                    role="radiogroup"
                    :aria-label="text.namePlatePlace"
                >
                    <button
                        v-for="place in NAME_PLATE_PLACES"
                        :key="place"
                        class="choice-button"
                        role="radio"
                        :class="{ active: settings.namePlatePlace === place }"
                        :aria-checked="settings.namePlatePlace === place"
                        @click="update({ namePlatePlace: place })"
                    >
                        {{ text.namePlatePlaces[place] }}
                    </button>
                </div>
            </div>
            <div class="setting">
                <span class="setting-name">{{ text.motion }}</span>
                <div
                    class="choices"
                    role="radiogroup"
                    :aria-label="text.motion"
                >
                    <button
                        v-for="choice in MOTION_CHOICES"
                        :key="choice"
                        class="choice-button"
                        role="radio"
                        :class="{ active: settings.motion === choice }"
                        :aria-checked="settings.motion === choice"
                        @click="update({ motion: choice })"
                    >
                        {{ text.motions[choice] }}
                    </button>
                </div>
                <span class="setting-value">{{ text.motionHelp }}</span>
            </div>
            <p class="setting-value">{{ text.accessibilityHelp }}</p>
            <button
                class="wide-button"
                @click="resetAccessibility"
            >{{ text.defaultAccessibility }}</button>
        </section>

        <section
            v-else
            ref="categoryArea"
            class="category keys panel-focus"
            tabindex="0"
            :aria-label="text.keys"
        >
            <div
                v-for="action in PLAYER_ACTIONS"
                :key="action"
                class="key-row"
                :class="{ listening: listeningFor === action }"
            >
                <span class="setting-name">{{ actionLabel(action) }}</span>
                <span class="inputs">
                    <span
                        v-for="input in settings.bindings[action]"
                        :key="JSON.stringify(input)"
                        class="input"
                    >
                        {{ describeInput(input) }}
                        <button
                            class="remove"
                            :aria-label="text.removeInput(describeInput(input))"
                            @click="remove(action, input)"
                        >×</button>
                    </span>
                    <span
                        v-if="settings.bindings[action].length === 0"
                        class="none"
                    >{{ text.noInput }}</span>
                </span>
                <button
                    class="add"
                    @click="listen(action)"
                >{{ listeningFor === action ? text.pressInput : text.addKey }}</button>
            </div>
            <p class="setting-value">{{ text.markTileHelp }}</p>
            <p class="setting-value touch-help">{{ text.touchHelp }}</p>
            <button
                class="wide-button"
                @click="resetKeys"
            >{{ text.defaultKeys }}</button>
        </section>
        <p
            class="notice"
            role="status"
        >{{ notice ?? (category === 'controls' && keyboardLayout === null ? text.keyPositions : '') }}</p>
    </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: 48px 120px;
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
.wide-button,
.add {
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
.choice-button {
  padding: 10px 28px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 8px;
  background: transparent;
  font: 24px/1.2 system-ui, sans-serif;
  color: #a3acbb;
  cursor: pointer;
}

.category-button.active,
.choice-button.active {
  border-color: rgb(120 220 255 / 0.8);
  background: #0e2a36;
  color: #9eeaff;
}

.choices {
  display: flex;
  gap: 12px;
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

.general > * {
  max-width: 900px;
}

.setting {
  display: grid;
  gap: 6px;
}

.setting-name {
  font-weight: 600;
  color: #9eeaff;
}

.hint {
  margin: -14px 0 0 36px;
  font-size: 20px;
}

.setting-value,
.none {
  color: #a3acbb;
}

input[type='range'] {
  width: 100%;
  accent-color: #9eeaff;
}

.check {
  display: flex;
  align-items: center;
  gap: 12px;
}

.check input {
  width: 24px;
  height: 24px;
  accent-color: #9eeaff;
}

.wide-button {
  align-self: flex-start;
}

/* Fingers are told only on screens without a mouse. */
.touch-help {
  display: none;
}

@media (hover: none) {
  .touch-help {
    display: block;
  }
}

.language {
  align-self: flex-start;
}

.keys {
  gap: 10px;
}

.key-row {
  display: grid;
  grid-template-columns: 240px 1fr auto;
  align-items: center;
  gap: 16px;
  padding: 6px 12px;
  border-radius: 8px;
}

.key-row.listening {
  background: #0e2a36;
}

.inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.input {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px 2px 12px;
  border: 1px solid rgb(120 220 255 / 0.3);
  /*
   * A radius just under half the chip's height rather than a huge one the browser must scale down:
   * Firefox, drawing with the graphics card on a zoomed page, leaves seams where the halves meet.
   */
  border-radius: 14px;
  font-size: 20px;
}

.remove {
  appearance: none;
  padding: 0 4px;
  border: 0;
  background: none;
  font: inherit;
  color: #a3acbb;
  cursor: pointer;
}

.add {
  padding: 6px 16px;
  font-size: 20px;
}

.notice {
  margin: auto 0 0;
  font-size: 22px;
  color: #a3acbb;
}
</style>
