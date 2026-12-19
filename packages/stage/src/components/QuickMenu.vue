<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { describeInput, menuKeys, type Bindings } from '../input/bindings'
import { useKeyboardLayout } from '../input/keyboardLayout'
import { useLocale } from '../i18n/locale'
import type { MenuButtons } from '../settings/playerSettings'
import { menuButtonLabel, type RunningMode } from '../player/useMenuFolding'
import { useFocusedElement } from '../app/focusedElement'
import { useStageMessages } from '../i18n/messages'

const props = defineProps<{
    bindings: Bindings
    showsKeys: boolean
    /** When ☰ is offered: never while the buttons are always shown. */
    menuButtons: MenuButtons
    isFolded: boolean
    /** What moves the story by itself, if anything: ☰ glows and tells screen readers. */
    running: RunningMode
    canGoBack: boolean
    isGameLocked: boolean
    isJournalOffered: boolean
    isMapOffered: boolean
    /** Offers the Party button, which shows the party's cards full screen during a walk. */
    isPartyOffered?: boolean
    /** During a walk, the Map and Party buttons stay shown, dimmed while a scene it plays goes on, so that the row keeps its places. */
    shownWalkButtons?: { map: boolean; party: boolean }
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
    >
        <div
            v-if="!isFolded"
            class="menu-buttons"
        >
            <button
                class="quick-button"
                :disabled="!canGoBack"
                @click.stop="emit('back')"
            >{{ messages.player.back }}<kbd
                v-if="menuKey.back"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.back }}</kbd></button>
            <button
                class="quick-button"
                @click.stop="emit('log')"
            >{{ messages.player.log }}<kbd
                v-if="menuKey.log"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.log }}</kbd></button>
            <button
                v-if="isJournalOffered"
                class="quick-button"
                @click.stop="emit('journal')"
            >{{ messages.player.journal }}<kbd
                v-if="menuKey.journal"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.journal }}</kbd></button>
            <button
                class="quick-button"
                :disabled="isGameLocked"
                @click.stop="emit('save')"
            >{{ messages.player.save }}<kbd
                v-if="menuKey.save"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.save }}</kbd></button>
            <button
                class="quick-button"
                :disabled="isGameLocked"
                @click.stop="emit('load')"
            >{{ messages.player.load }}<kbd
                v-if="menuKey.load"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.load }}</kbd></button>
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
            >{{ messages.player.auto }}<kbd
                v-if="menuKey.auto"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.auto }}</kbd></button>
            <button
                class="quick-button"
                :class="{ active: isSkipping }"
                :aria-pressed="isSkipping"
                @click.stop="emit('skip')"
            >{{ messages.player.skip }}<kbd
                v-if="menuKey.skip"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.skip }}</kbd></button>
            <button
                v-if="isMapOffered || shownWalkButtons?.map"
                class="quick-button"
                :disabled="!isMapOffered"
                @click.stop="emit('map')"
            >{{ messages.player.map }}<kbd
                v-if="menuKey.map"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.map }}</kbd></button>
            <button
                v-if="isPartyOffered || shownWalkButtons?.party"
                class="quick-button"
                :disabled="!isPartyOffered"
                @click.stop="emit('party')"
            >{{ messages.player.party }}<kbd
                v-if="menuKey.party"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.party }}</kbd></button>
            <button
                class="quick-button"
                @click.stop="emit('settings')"
            >{{ messages.player.settings }}<kbd
                v-if="menuKey.settings"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.settings }}</kbd></button>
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
            <span aria-hidden="true">☰</span><kbd
                v-if="menuKey.foldMenu"
                class="stage-key"
                aria-hidden="true"
            >{{ menuKey.foldMenu }}</kbd>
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

.quick-button:hover:not(:disabled),
.quick-button:focus-visible {
  outline: none;
  border-color: #9eeaff;
  background: #0e2a36;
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

.quick-button:disabled {
  opacity: 0.35;
  cursor: default;
}
</style>
