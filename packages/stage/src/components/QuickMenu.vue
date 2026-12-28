<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { describeInput, menuKeys, type Bindings } from '../input/bindings'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale } from '../i18n/locale'
import type { MenuButtons } from '../settings/playerSettings'
import { menuButtonLabel, type RunningMode } from '../player/useMenuFolding'
import type { WalkButtonState } from '../player/usePlayerControls'
import { useFocusedElement } from '../app/focusedElement'
import { useStageMessages } from '../i18n/messages'
import StageKey from './StageKey.vue'

const props = defineProps<{
    bindings: Bindings
    showsKeys: boolean
    /** When ☰ is offered: never while the buttons are always shown. */
    menuButtons: MenuButtons
    isFolded: boolean
    /** Draws the buttons closer together, where the interface is drawn large beside a framed view. */
    isNarrow: boolean
    /** What moves the story by itself, if anything: ☰ glows and tells screen readers. */
    running: RunningMode
    canGoBack: boolean
    isGameLocked: boolean
    isJournalOffered: boolean
    /** Shows the Routes button, which opens the routes explored. */
    isRoutesShown: boolean
    /** The buttons of a walk: Map, the dungeon map, and Party, the party's cards full screen. */
    walkButtons: Readonly<Record<'map' | 'party', WalkButtonState>>
    /** Offers the State button, for an author testing the story. */
    canInspect: boolean
    isStateShown: boolean
    isAuto: boolean
    isSkipping: boolean
}>()
const emit = defineEmits<{
    back: []
    log: []
    journal: []
    save: []
    load: []
    state: []
    auto: []
    skip: []
    routes: []
    map: []
    party: []
    settings: []
    fold: []
}>()

const locale = useLocale()
const keyboardLayout = useKeyboardLayout()
const messages = useStageMessages()

/** The key each button shows beside its name, when the player asks for keys. Empty for none. */
const menuKey = computed(() => menuKeys(props.bindings, props.showsKeys, input => describeInput(input, locale.value, keyboardLayout.value)))

const foldButtonLabel = computed(() => menuButtonLabel(props.running, messages.value.player))
const menu = useTemplateRef<HTMLElement>('menu')
const foldButton = useTemplateRef<HTMLButtonElement>('foldButton')
const focusedElement = useFocusedElement()

/**
 * A button folded away hands the focus to ☰ before it goes: the focus stays on the menu, and a panel
 * the button opened from the keyboard gives the focus back there.
 */
watch(() => props.isFolded, isFolded => {
    const focused = focusedElement()

    if (isFolded && focused !== null && focused !== foldButton.value && menu.value?.contains(focused) === true) {
        foldButton.value?.focus({ preventScroll: true })
    }
})
</script>

<template>
    <div
        ref="menu"
        class="quick-menu"
        :class="{ narrow: isNarrow }"
    >
        <div
            v-if="!isFolded"
            class="menu-buttons"
        >
            <button
                class="quick-button"
                :disabled="!canGoBack"
                @click.stop="emit('back')"
            >{{ messages.player.back }}<StageKey
                v-if="menuKey.back"
                :name="menuKey.back"
            /></button>
            <button
                class="quick-button"
                @click.stop="emit('log')"
            >{{ messages.player.log }}<StageKey
                v-if="menuKey.log"
                :name="menuKey.log"
            /></button>
            <button
                v-if="isJournalOffered"
                class="quick-button"
                @click.stop="emit('journal')"
            >{{ messages.player.journal }}<StageKey
                v-if="menuKey.journal"
                :name="menuKey.journal"
            /></button>
            <button
                class="quick-button"
                :disabled="isGameLocked"
                @click.stop="emit('save')"
            >{{ messages.player.save }}<StageKey
                v-if="menuKey.save"
                :name="menuKey.save"
            /></button>
            <button
                class="quick-button"
                :disabled="isGameLocked"
                @click.stop="emit('load')"
            >{{ messages.player.load }}<StageKey
                v-if="menuKey.load"
                :name="menuKey.load"
            /></button>
            <button
                v-if="canInspect"
                class="quick-button"
                :class="{ active: isStateShown }"
                :aria-pressed="isStateShown"
                @click.stop="emit('state')"
            >{{ messages.player.state }}</button>
            <button
                class="quick-button auto-button"
                :class="{ active: isAuto }"
                :aria-pressed="isAuto"
                @click.stop="emit('auto')"
            >{{ messages.player.auto }}<StageKey
                v-if="menuKey.auto"
                :name="menuKey.auto"
            /></button>
            <button
                class="quick-button"
                :class="{ active: isSkipping }"
                :aria-pressed="isSkipping"
                @click.stop="emit('skip')"
            >{{ messages.player.skip }}<StageKey
                v-if="menuKey.skip"
                :name="menuKey.skip"
            /></button>
            <button
                v-if="isRoutesShown"
                class="quick-button"
                @click.stop="emit('routes')"
            >{{ messages.player.routes }}<StageKey
                v-if="menuKey.routes"
                :name="menuKey.routes"
            /></button>
            <button
                v-if="walkButtons.map !== 'hidden'"
                class="quick-button"
                :disabled="walkButtons.map === 'dimmed'"
                @click.stop="emit('map')"
            >{{ messages.player.map }}<StageKey
                v-if="menuKey.map"
                :name="menuKey.map"
            /></button>
            <button
                v-if="walkButtons.party !== 'hidden'"
                class="quick-button"
                :disabled="walkButtons.party === 'dimmed'"
                @click.stop="emit('party')"
            >{{ messages.player.party }}<StageKey
                v-if="menuKey.party"
                :name="menuKey.party"
            /></button>
            <button
                class="quick-button"
                @click.stop="emit('settings')"
            >{{ messages.player.settings }}<StageKey
                v-if="menuKey.settings"
                :name="menuKey.settings"
            /></button>
        </div>
        <button
            v-if="menuButtons !== 'always'"
            ref="foldButton"
            class="quick-button fold-button"
            :class="{ lit: running !== null }"
            :aria-label="foldButtonLabel"
            :aria-expanded="!isFolded"
            @click.stop="emit('fold')"
        >
            <span aria-hidden="true">☰</span><StageKey
                v-if="menuKey.foldMenu"
                :name="menuKey.foldMenu"
            />
        </button>
    </div>
</template>

<style scoped>
/* Above the box and the speaker's name plate, wherever it stands. ☰ goes at the end of its last row. */
.quick-menu {
  position: absolute;
  right: var(--menu-right);
  bottom: 310px;
  display: flex;
  align-items: flex-end;
  max-width: calc(100% - var(--menu-right));
  gap: 16px;
}

/* Under full-screen text, the menu goes to the bottom edge, above the party's row when it runs along it. */
.quick-menu.low {
  bottom: calc(48px + var(--party-below, 0px));
}

/* A second row would take its height from the framed view. */
.quick-menu.narrow,
.narrow .menu-buttons {
  gap: 8px;
}

.menu-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  min-width: 0;
  gap: 16px;
}

.fold-button {
  flex: none;
}

.quick-button {
  padding: 8px 20px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 8px;
  background: rgb(8 10 16 / 0.85);
  font: 24px/1.2 system-ui, sans-serif;
  color: #9eeaff;
  cursor: pointer;
}

.narrow .quick-button {
  padding-inline: 10px;
  font-size: 20px;
}

.quick-button:hover:not(:disabled),
.quick-button:focus-visible {
  outline: none;
  border-color: #9eeaff;
  background: #0e2a36;
}

/* The keyboard's focus, a ring around the button, apart from the mouse's hover. */
.quick-button:focus-visible {
  outline: 2px solid #9eeaff;
  outline-offset: 2px;
}

.quick-button.active {
  border-color: #9eeaff;
  background: #0e2a36;
}

/* While auto or skipping moves the story, ☰ glows, folded or not. */
.fold-button.lit {
  border-color: #9eeaff;
  background: #0e2a36;
  color: #e6fbff;
  box-shadow: 0 0 20px rgb(0 200 255 / 0.8);
}

/* Dimmed words on the button's own dark backing, which stays legible over a bright background. */
.quick-button:disabled {
  border-color: rgb(120 220 255 / 0.15);
  color: rgb(158 234 255 / 0.4);
  cursor: default;
}
</style>
