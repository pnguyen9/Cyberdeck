<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useMessages } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'
import { textRuns, type StyledPart } from '../textRuns'
import { useDialogFocus } from '../app/useDialogFocus'

/**
 * Text over the whole screen, as in a book: the pages of the screen one under the other, the last
 * one typed as the text box would.
 */
const props = defineProps<{
    pages: readonly {
        id: string
        speaker: string | null
        speakerClasses?: readonly string[]
        speakerColor?: string | null
        text: string
        styles: readonly StyledPart[]
    }[]
    /** Characters shown of the last page. Earlier pages are complete. */
    visibleLength: number
    isComplete: boolean
}>()

const paragraphs = computed(() => props.pages.map((page, index) => ({
    id: page.id,
    speaker: page.speaker,
    speakerClasses: page.speakerClasses ?? [],
    speakerStyle: page.speakerColor == null ? undefined : { color: page.speakerColor },
    runs: textRuns(page.text, index === props.pages.length - 1 ? props.visibleLength : page.text.length, page.styles),
})))

/** Text the player chose larger may run past the screen: with the focus, the arrow keys scroll it. */
const fullText = useTemplateRef<HTMLElement>('fullText')
const text = useMessages(playerMessages)

useDialogFocus(() => fullText.value)
</script>

<template>
    <div
        ref="fullText"
        class="full-text"
        role="region"
        :aria-label="text.storyText"
        tabindex="-1"
    >
        <!-- Typed a letter at a time: screen readers hear each page whole from the player's announcements instead. -->
        <div aria-hidden="true">
            <div
                v-for="paragraph in paragraphs"
                :key="paragraph.id"
                class="paragraph"
            >
                <div
                    v-if="paragraph.speaker !== null"
                    class="speaker"
                    :class="paragraph.speakerClasses"
                    :style="paragraph.speakerStyle"
                >{{ paragraph.speaker }}</div>
                <p class="paragraph-text">
                    <span
                        v-for="run in paragraph.runs"
                        :key="run.start"
                        :class="run.classes"
                    >{{ run.text }}</span>
                </p>
            </div>
            <div
                v-if="isComplete"
                class="continue-mark"
            >▼</div>
        </div>
    </div>
</template>

<style scoped>
/* Room for a full screen: five pages of two lines, names on their plates, the menu below. */
.full-text {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  padding: 70px 260px 150px;
  background: rgb(5 7 12 / 0.82);
  /* The line height in pixels, inherited as such: a larger style keeps the lines where they are. */
  font: calc(34px * var(--text-scale, 1)) / calc(49px * var(--text-scale, 1)) Gelasio, Georgia, serif;
  /* Text the player chose larger may not hold on one screen: it scrolls rather than spill. */
  overflow-y: auto;
  color: #f2f4f8;
  outline: none;
}

.paragraph {
  margin: 0 0 18px;
}

.paragraph-text {
  margin: 0;
}

/* The plate of the text box, smaller: the name apart from what is said. */
.speaker {
  display: inline-block;
  margin-bottom: 6px;
}

/* Below anything a game's CSS says of its plates. */
:where(.speaker) {
  padding: 4px 18px;
  border: 2px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  font: 600 24px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.not-yet-shown {
  visibility: hidden;
}

.continue-mark {
  position: absolute;
  right: 120px;
  bottom: 80px;
  font-size: 28px;
  color: rgb(120 220 255 / 0.8);
  animation: blink 1s steps(2, start) infinite;
}

@keyframes blink {
  to {
    visibility: hidden;
  }
}

</style>

