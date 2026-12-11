<script setup lang="ts">
import type { StoredChoice } from '@cyberdeck/core'
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { useMessages } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'
import type { ScheduledTask, Scheduler } from '../playback/timers'
import { useFocusedElement } from '../app/focusedElement'
import { stepFocus } from '../app/useDialogFocus'
import { useScrollEdges } from '../app/useScrollEdges'
import type { KeyPress } from '../input/usePlayerInput'
import { usePlayerSurroundings } from '../player/playerSurroundings'

const props = defineProps<{
    choice: StoredChoice
    /** For a timed choice: the time left and the whole time, which the bar shows running out. */
    time?: { leftMs: number; limitMs: number } | null
    scheduler: Scheduler
}>()
const text = useMessages(playerMessages)
const timeBarStyle = computed(() => props.time == null ? undefined : {
    '--time-left': String(props.time.leftMs / props.time.limitMs),
    animationDuration: `${String(props.time.leftMs)}ms`,
})
const emit = defineEmits<{ choose: [optionId: string] }>()
/** The option taken when the time runs out, while it runs: it carries the bar and a clock, so that waiting says what it picks. */
const waitedOptionId = computed(() =>
    timeBarStyle.value === undefined ? null : (props.choice.options.find(option => option.timeout === true)?.id ?? null))

/**
 * Players press keys and click quickly to get through text. Options start unfocused and ignore
 * clicks for a moment, so that a press meant for the previous page never picks an option.
 */
const ARMING_DELAY_MILLISECONDS = 400

/** From five options on, they are drawn smaller and closer, so that more fit above the text box. */
const COMPACT_FROM = 5
const isCompact = computed(() => props.choice.options.length >= COMPACT_FROM)

/**
 * `[choice: Action below]`: the options side by side where the text box stands, leaving the middle
 * of the stage to the pictures. They make a row of up to three, two by two for four, then three or
 * four columns.
 */
const columnsBelow = computed(() => {
    const count = props.choice.options.length

    return count <= 3 ? count : count === 4 ? 2 : count <= 6 ? 3 : 4
})

/**
 * A list still longer than its place scrolls, its edges fading where more options lie beyond. The
 * wheel scrolls it, and does not go back or on, until it reaches an end.
 */
const menu = useTemplateRef<HTMLElement>('menu')
const { moreUp: moreAbove, moreDown: moreBelow, measure: measureScroll } = useScrollEdges(menu)

function onWheel(event: WheelEvent) {
    if ((event.deltaY < 0 && moreAbove.value) || (event.deltaY > 0 && moreBelow.value)) {
        event.stopPropagation()
    }
}

const optionButtons = useTemplateRef<HTMLButtonElement[]>('optionButtons')
const focusedElement = useFocusedElement()
const { page } = usePlayerSurroundings()
const isArmed = ref(false)
let armingTimer: ScheduledTask | undefined

function choose(optionId: string) {
    if (isArmed.value) {
        emit('choose', optionId)
    }
}

/**
 * Up and down arrows focus the options, and the first press enters the menu. Enter or Space then
 * picks, as on any button. Left and right stay free for going back and forward. Whether the key was
 * taken: its default is then cancelled.
 */
function pressKey(press: KeyPress): boolean {
    const step = { ArrowDown: 1, ArrowUp: -1 }[press.code]
    const buttons = optionButtons.value ?? []

    if (step === undefined || buttons.length === 0) {
        return false
    }
    stepFocus(buttons, focusedElement(), { step, enteringIndex: step > 0 ? 0 : buttons.length - 1, wraps: true })
    return true
}

/** The menu listens to keys only: the player's view has the mouse buttons. */
let stopListening = () => {}

onMounted(() => {
    armingTimer = props.scheduler.start(() => {
        isArmed.value = true
    }, ARMING_DELAY_MILLISECONDS)
    stopListening = page.listenToInputs({ pressKey, pressButton: () => false, releaseButton: () => false })
})

onUnmounted(() => {
    armingTimer?.cancel()
    stopListening()
})
</script>

<template>
    <div
        ref="menu"
        class="choice-menu"
        :class="{ armed: isArmed, compact: isCompact, below: choice.below === true, 'more-above': moreAbove, 'more-below': moreBelow }"
        :style="choice.below === true ? { '--columns-below': columnsBelow } : undefined"
        role="menu"
        @scroll="measureScroll"
        @wheel="onWheel"
    >
        <button
            v-for="option in choice.options"
            ref="optionButtons"
            :key="option.id"
            class="option"
            :class="{ waited: option.id === waitedOptionId }"
            role="menuitem"
            :aria-label="option.id === waitedOptionId ? text.takenWhenTimeRunsOut(option.text) : undefined"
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
</template>

<style scoped>
.choice-menu {
  position: absolute;
  inset: 24px 0 calc(var(--quick-menu-top, 357px) + 3px);
  /* The options keep within the stage however large the interface is drawn: `cqw` is the menu's width. */
  container-type: inline-size;
  /* One column as wide as the widest option, so that all of them share its width. */
  display: grid;
  grid-template-columns: fit-content(100%);
  justify-content: center;
  /* Centred while the options fit. From the top once they overflow, so that none is out of reach. */
  align-content: safe center;
  gap: 28px;
  overflow-y: auto;
  padding: 12px 0;
}

.option {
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

.compact {
  gap: 14px;
}

.compact .option {
  padding: 14px 40px;
  font-size: calc(32px * var(--text-scale, 1));
}

/*
 * Along the bottom, over the place of the text box, up to the row of buttons above it: as many
 * columns as the options need, each as wide, a shorter last row centred. Options too many for the
 * place scroll from the first, none out of reach.
 */
.choice-menu.below {
  inset: auto 0 48px;
  left: 50%;
  width: var(--box-width);
  max-height: calc(var(--quick-menu-bottom, 310px) - 64px);
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-content: safe end;
  gap: 16px 20px;
}

.below .option {
  flex: 0 0 calc((100% - (var(--columns-below) - 1) * 20px) / var(--columns-below));
  box-sizing: border-box;
  min-width: 0;
  max-width: none;
  padding: 18px 28px;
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

.armed .option:hover,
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
