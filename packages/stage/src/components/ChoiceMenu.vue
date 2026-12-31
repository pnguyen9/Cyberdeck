<script setup lang="ts">
import type { StoredChoice } from '@cyberdeck/core'
import { computed, onMounted, useTemplateRef } from 'vue'
import type { Bindings } from '../input/bindings'
import { useActionKeys } from '../input/useKeyName'
import type { Scheduler } from '../ports/timers'
import { useFocusedElement } from '../app/focusedElement'
import { focusAndReveal } from '../app/useDialogFocus'
import { useScrollEdges } from '../app/useScrollEdges'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { CHOICE_BELOW_HEIGHT } from '../player/usePlayerLayout'
import { useChoiceMenu, type ChoiceTime } from '../player/useChoiceMenu'
import type { Messages } from '../i18n/messages'
import StageKey from './StageKey.vue'

const props = defineProps<{
    choice: StoredChoice
    /** For a timed choice: the time left and the whole time, which the bar shows running out. */
    time?: ChoiceTime | null
    scheduler: Scheduler
    /** The place of the option focused once the options take clicks: the one picked last, where the player asked for it; the first without one. */
    selectedIndex?: number | null
    /** `, buttons stay`: the options stay in view, dimmed, and take no press while the staging after the pick plays. */
    isHeld?: boolean
    /** The player's inputs, and whether buttons show their keys: the button backing out then shows the key that presses it. */
    bindings: Bindings
    showsKeys: boolean
    /** The words the menu writes among the story's options, such as the prompt under a choice on cards: in the story's language, like the options. */
    words: Messages['player']
    /** At a choice picked on cards, the move the card picked is for, which the prompt names: « Wren strikes ». Null for none. */
    move?: string | null
    /** Whether the arrows are the menu's: false while a panel covers it. */
    takesKeys: boolean
}>()
const emit = defineEmits<{ choose: [optionId: string] }>()

/**
 * A list still longer than its place scrolls, its edges fading where more options lie beyond, the button backing out
 * staying under it. The wheel scrolls it, and does not go back or on, until it reaches an end.
 */
const options = useTemplateRef<HTMLElement>('options')
const menu = useTemplateRef<HTMLElement>('menu')
const { moreUp: moreAbove, moreDown: moreBelow, measure: measureScroll } = useScrollEdges(options)

function onWheel(event: WheelEvent) {
    if ((event.deltaY < 0 && moreAbove.value) || (event.deltaY > 0 && moreBelow.value)) {
        event.stopPropagation()
    }
}

const optionButtons = useTemplateRef<HTMLButtonElement[]>('optionButtons')
const cancelButton = useTemplateRef<HTMLButtonElement>('cancelButton')
/** The menu's buttons in order: the listed options, then the one backing out. */
const buttons = () => [...optionButtons.value ?? [], ...cancelButton.value === null ? [] : [cancelButton.value]]
const focusedElement = useFocusedElement()
const { page } = usePlayerSurroundings()
const choiceMenu = useChoiceMenu({
    choice: () => props.choice,
    time: () => props.time,
    scheduler: props.scheduler,
    page,
    buttonBoxes: () => buttons().map(button => button.getBoundingClientRect()),
    focusedButton: () => buttons().findIndex(button => button === focusedElement()),
    takesKeys: () => props.takesKeys,
    selectedIndex: () => props.selectedIndex ?? null,
    focusOption: index => focusAndReveal(buttons()[index], { focusVisible: true }),
    choose: optionId => emit('choose', optionId),
    text: () => props.words,
    move: () => props.move ?? null,
    isHeld: () => props.isHeld,
})
const actionKeys = useActionKeys(() => props.bindings)
/** The key the button backing out shows, empty for none. */
const cancelKey = computed(() => props.showsKeys ? actionKeys.value.cancelChoice : '')
const { listedOptions, cancelOption, targetPrompt, isArmed, isCompact, columnsBelow, timeBarStyle, waitedOptionId, ariaLabelOf, choose } = choiceMenu

onMounted(choiceMenu.start)

defineExpose({
    element: () => menu.value,
    /** The button backing out, which the arrows reach from the cards at a choice picked on them: null while none is drawn. */
    cancelButton: () => cancelButton.value === null ? null : {
        box: () => cancelButton.value?.getBoundingClientRect() ?? null,
        hasFocus: () => cancelButton.value !== null && focusedElement() === cancelButton.value,
        focus: () => cancelButton.value?.focus({ focusVisible: true }),
    },
})
</script>

<template>
    <div
        ref="menu"
        class="choice-menu"
        :class="{
            armed: isArmed,
            held: isHeld,
            compact: isCompact,
            below: choice.below === true,
            'on-cards': choice.onCards !== undefined,
        }"
        :style="choice.below === true ? { '--columns-below': columnsBelow, maxHeight: `${CHOICE_BELOW_HEIGHT}px` } : undefined"
        role="menu"
    >
        <div
            v-if="listedOptions.length > 0"
            ref="options"
            class="options"
            :class="{ 'more-above': moreAbove, 'more-below': moreBelow }"
            @scroll="measureScroll"
            @wheel="onWheel"
        >
            <button
                v-for="option in listedOptions"
                ref="optionButtons"
                :key="option.id"
                class="option"
                :class="{ waited: option.id === waitedOptionId }"
                role="menuitem"
                :aria-label="ariaLabelOf(option.id)"
                :aria-disabled="isHeld ? 'true' : undefined"
                @click.stop="choose(option.id)"
            >
                <span
                    v-if="option.id === waitedOptionId"
                    class="clock"
                    aria-hidden="true"
                >⏱ </span>{{ option.text }}
                <span
                    v-if="option.id === waitedOptionId"
                    class="time"
                    aria-hidden="true"
                >
                    <span
                        class="time-left"
                        :style="timeBarStyle"
                    />
                </span>
            </button>
        </div>
        <p
            v-if="targetPrompt !== null"
            class="target-prompt"
        >
            {{ targetPrompt }}
        </p>
        <button
            v-if="cancelOption !== null"
            ref="cancelButton"
            class="option cancel"
            role="menuitem"
            :aria-disabled="isHeld ? 'true' : undefined"
            @click.stop="choose(cancelOption.id)"
        >
            {{ cancelOption.text }}<StageKey
                v-if="cancelKey !== ''"
                :name="cancelKey"
            />
        </button>
    </div>
</template>

<style scoped>
/* The options, then what stays under them however many they are: how to pick a card, the button backing out. */
.choice-menu {
  position: absolute;
  inset: calc(24px + var(--party-above, 0px)) 0 calc(var(--quick-menu-top, 357px) + 3px);
  /* The gauges behind it take their clicks. */
  pointer-events: none;
  /* The options keep within the stage however large the interface is drawn: `cqw` is the menu's width. */
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  align-items: center;
  /* Centred while the options fit. From the top once they overflow, so that none is out of reach. */
  justify-content: safe center;
}

/* One column as wide as the widest option, so that all of them share its width; the column scrolls past its room. */
.options {
  flex: 0 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: fit-content(100%);
  justify-content: center;
  gap: 28px;
  max-width: 100%;
  overflow-y: auto;
  padding: 12px 0;
  pointer-events: auto;
}

.option {
  pointer-events: auto;
  flex: none;
  min-width: min(900px, 100cqw - 96px);
  max-width: calc(100cqw - 96px);
  box-sizing: border-box;
  padding: 26px 48px;
  border-radius: 14px;
  border: 2px solid rgb(120 220 255 / 0.4);
  background: rgb(8 10 16 / 0.85);
  font: calc(38px * var(--text-scale, 1))/1.3 Gelasio, Georgia, serif;
  color: #f2f4f8;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.4s ease;
}

.armed .option {
  opacity: 1;
}

/*
 * Held while the staging after a pick plays: dimmed, the focus kept where it was, so that the player sees where
 * the next press goes. A disabled button would lose the focus.
 */
.armed.held .option {
  opacity: 0.5;
  cursor: default;
}

.compact .options {
  gap: 14px;
}

.compact .options .option {
  padding: 14px 40px;
  font-size: calc(32px * var(--text-scale, 1));
}

/*
 * Along the bottom, over the place of the text box, up to the row of buttons above it: as many
 * columns as the options need, each as wide, a shorter last row centred. Options too many for the
 * place scroll from the first, none out of reach.
 */
.choice-menu.below {
  inset: auto 0 calc(var(--box-bottom, 48px) + var(--party-below, 0px));
  left: 50%;
  width: var(--box-width);
  transform: translateX(-50%);
  justify-content: flex-end;
}

.below .options {
  display: flex;
  width: 100%;
  flex-wrap: wrap;
  justify-content: center;
  align-content: safe end;
  gap: 12px 20px;
  padding: 4px 0;
}

.below .options .option {
  flex: 0 0 calc((100% - (var(--columns-below) - 1) * 20px) / var(--columns-below));
  box-sizing: border-box;
  min-width: 0;
  max-width: none;
  padding: 16px 28px;
}

.below.compact .options .option {
  padding: 12px 24px;
}

/*
 * The option that backs out, `[cancel]`, which Escape, the right button and a two-finger tap press too: apart under
 * the others, never scrolled away, and plainer than they are, its words after a back arrow that screen readers skip.
 * Its click reaches past its edges toward a finger's width.
 */
.option.cancel {
  position: relative;
  flex: none;
  min-width: 0;
  max-width: calc(100cqw - 96px);
  margin-top: 20px;
  padding: 4px 28px;
  border: 2px dashed rgb(158 234 255 / 0.45);
  border-radius: 10px;
  /* A faint veil, enough to read it over a busy picture. */
  background: rgb(8 10 16 / 0.5);
  font-size: calc(32px * var(--text-scale, 1));
  color: #c8d2e0;
  text-shadow: 0 2px 8px rgb(0 0 0 / 0.9);
}

.option.cancel::before {
  content: "\2039\00a0" / "";
}

.option.cancel::after {
  content: "";
  position: absolute;
  inset: -12px -20px;
}

/* At a choice picked on cards, the cards are the options: only how to pick one and the small button that backs out stay, low. */
.choice-menu.on-cards {
  justify-content: flex-end;
}

/* Over a framed view, its button backing out clear of the frame's lower edge. */
.choice-menu.on-cards:not(.below) {
  padding-bottom: 32px;
}

.target-prompt {
  flex: none;
  margin: 0;
  font: calc(32px * var(--text-scale, 1))/1.3 Gelasio, Georgia, serif;
  color: #f2f4f8;
  text-align: center;
  text-shadow: 0 2px 8px rgb(0 0 0 / 0.8);
}

/* Where more options lie beyond the edge, the list fades out there. */
.more-below {
  mask-image: linear-gradient(black calc(100% - 80px), transparent);
}

.more-above {
  mask-image: linear-gradient(transparent, black 80px);
}

.more-above.more-below {
  mask-image: linear-gradient(transparent, black 80px, black calc(100% - 80px), transparent);
}

.armed:not(.held) .option:hover,
.armed .option:focus-visible {
  outline: none;
  border-color: #9eeaff;
  background: #0e2a36;
  box-shadow: 0 0 30px rgb(0 200 255 / 0.25);
}

/* The option waiting takes: a clock before it, the time running out along its lower edge. */
.clock {
  opacity: 0.7;
}

.option.waited {
  position: relative;
  overflow: hidden;
}

.time {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 8px;
  background: rgb(120 220 255 / 0.15);
}

.time-left {
  display: block;
  height: 100%;
  background: #9eeaff;
  transform-origin: left;
  animation-name: run-out;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

@keyframes run-out {
  from {
    transform: scaleX(var(--time-left));
  }
  to {
    transform: scaleX(0);
  }
}

</style>
