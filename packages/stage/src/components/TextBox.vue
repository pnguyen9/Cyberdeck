<script setup lang="ts">
import { computed } from 'vue'
import { textRuns, type StyledPart } from '../shared/textRuns'
import {
    TEXTBOX_FONT_FAMILY,
    TEXTBOX_FONT_SIZE,
    TEXTBOX_LINE_HEIGHT,
    TEXTBOX_MAX_LINES,
    TEXTBOX_PADDING,
} from '../shared/textboxLayout'
import { boxStyle as boxStyleOf, plateStyle as plateStyleOf } from '../player/textBoxStyles'

const props = defineProps<{
    speaker: string | null
    text: string
    visibleLength: number
    isComplete: boolean
    /** Parts of the text in a style, with the properties of the style. */
    styles?: readonly StyledPart[]
    /**
     * Where the speaker stands on stage, in percent of its width. The name plate sits above it. Null
     * puts the plate at the left.
     */
    speakerX?: number | null
    /** The width of the stage the box is laid out on, smaller than the pictures' when the interface is drawn larger. */
    stageWidth: number
    /** The box's own width, padding included, as `textboxWidth` gives it for that stage. */
    boxWidth: number
    /** As the player chose: sliding to the speaker, jumping there, or staying at one place over the box. */
    plateMotion?: 'slide' | 'jump' | 'fixed'
    platePlace?: 'left' | 'middle' | 'right'
    /** The game's looks for the box and the plate: classes of its styles and CSS, a picture frame, the speaker's colour. */
    boxClasses?: readonly string[]
    boxFrame?: string | null
    plateClasses?: readonly string[]
    plateFrame?: string | null
    plateColor?: string | null
    /** The place heading the box, `[place: School rooftop]`, or the dungeon's during a walk. Null for none. */
    heading?: string | null
}>()

const boxStyle = computed(() => boxStyleOf(props.boxFrame))
const plateStyle = computed(() => plateStyleOf(props))

const runs = computed(() => textRuns(props.text, props.visibleLength, props.styles ?? []))

const textWidth = computed(() => `${String(props.boxWidth - 2 * TEXTBOX_PADDING)}px`)
const padding = `${String(TEXTBOX_PADDING)}px`
const fontSize = `${String(TEXTBOX_FONT_SIZE)}px`
const textHeight = `${String(TEXTBOX_FONT_SIZE * TEXTBOX_LINE_HEIGHT * TEXTBOX_MAX_LINES)}px`
/** In pixels, inherited as such: a larger style draws larger letters without making its line taller. */
const lineHeight = `${String(TEXTBOX_FONT_SIZE * TEXTBOX_LINE_HEIGHT)}px`
</script>

<template>
    <div
        class="textbox"
        :class="boxClasses"
        :style="boxStyle"
        aria-hidden="true"
    >
        <!-- Typed a letter at a time: screen readers hear the page whole from the player's announcements instead. -->
        <div
            v-if="speaker !== null"
            class="speaker"
            :class="plateClasses"
            :style="plateStyle"
        >{{ speaker }}</div>
        <p
            v-if="heading != null"
            class="place-heading"
        >{{ heading }}</p>
        <p class="text">
            <span
                v-for="run in runs"
                :key="run.start"
                :class="run.classes"
            >{{ run.text }}</span>
        </p>
        <div
            v-if="isComplete"
            class="continue-mark"
            aria-hidden="true"
        >▼</div>
    </div>
</template>

<style scoped>
.textbox {
  position: absolute;
  left: 50%;
  /* Above the party's row when it runs along the bottom edge. */
  bottom: calc(var(--box-bottom, 48px) + var(--party-below, 0px));
  transform: translateX(-50%);
  box-sizing: content-box;
  width: v-bind(textWidth);
  /* Under a framed view, as high as the walk's message box: neither moves the view. */
  min-height: var(--text-box-lines-height, 0);
  padding: var(--box-padding-top, 44px) v-bind(padding) var(--box-padding-bottom, 40px);
}

/* How the box and the plate look, below anything a game's CSS says: `.text-box`, `.name-plate`, a character's class. */
:where(.textbox) {
  border-radius: 20px;
  background: rgb(8 10 16 / 0.82);
  border: 2px solid rgb(120 220 255 / 0.35);
  box-shadow: 0 0 40px rgb(0 200 255 / 0.12);
  color: #f2f4f8;
}

.speaker {
  position: absolute;
  transition: left 0.3s ease;
  top: -30px;
  left: 56px;
}

.less-motion .speaker {
  transition: none;
}

:where(.speaker) {
  padding: 8px 28px;
  border-radius: 10px;
  background: #0e2a36;
  border: 2px solid rgb(120 220 255 / 0.5);
  font: 600 32px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

/*
 * A game's CSS draws within the text's lines, never over the menu or the stage around them. Text the
 * player chose larger, or in a plainer font, takes more lines: the box grows upwards to hold them.
 */
.text {
  contain: paint;
  min-height: calc(v-bind(textHeight) * var(--text-scale, 1) * var(--box-leading, 1));
  margin: 0;
  font-family: v-bind(TEXTBOX_FONT_FAMILY);
  font-size: calc(v-bind(fontSize) * var(--text-scale, 1));
  line-height: calc(v-bind(lineHeight) * var(--text-scale, 1) * var(--box-leading, 1));
  overflow-wrap: normal;
}

/* The place, along the top of the box as over a walk's message box: amber small capitals, on one line. */
.place-heading {
  margin: -20px 0 4px;
  overflow: hidden;
  font: 600 calc(30px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
  font-variant: small-caps;
  letter-spacing: 0.04em;
  color: #e8c68e;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Under a name plate, the heading goes down clear of it; the text keeps its place, so that the box keeps its height. */
.speaker + .place-heading {
  margin: -4px 0 -12px;
}

/* Laid out but invisible: lines break where they will once fully shown, instead of words jumping lines while typing. */
.not-yet-shown {
  visibility: hidden;
}

.continue-mark {
  position: absolute;
  right: 40px;
  bottom: 20px;
  font-size: 24px;
  color: rgb(120 220 255 / 0.8);
  animation: blink 1s steps(2, start) infinite;
}

@keyframes blink {
  to {
    visibility: hidden;
  }
}

</style>

