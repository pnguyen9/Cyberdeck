<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'

/**
 * A name, a number or a code the story asks the player for, over the stage; during a walk or along a street, in one
 * row along the foot of the framed view, so that what the view shows (a door asking a riddle) stays in sight.
 */
const props = withDefaults(defineProps<{
    /** The field's id, which its label points to. */
    fieldId: string
    label: string
    placeholder: string
    maxlength: number
    /** The keyboard a phone shows for the field, when not the letters'. */
    inputmode?: 'decimal' | null
    /** Whether the field takes a code, kept as typed: no capital put first, no word corrected or underlined. */
    isVerbatim?: boolean
    /** The bounds of a number, shown under its name. Empty for none. */
    bounds?: string
    /** What the field says of the typed value, read out as it changes. Null for none. */
    note?: string | null
    /** Whether the typed value can be confirmed. */
    isTaken?: boolean
    confirmLabel: string
    /** Asked while a framed view shows. */
    isInView?: boolean
}>(), { inputmode: null, isVerbatim: false, bounds: '', note: null, isTaken: true, isInView: false })
const emit = defineEmits<{ answer: [] }>()
const typed = defineModel<string>({ required: true })

const noteId = `${props.fieldId}-note`
const field = useTemplateRef<HTMLInputElement>('field')

watch(field, input => input?.focus())
</script>

<template>
    <form
        class="ask"
        :class="{ 'in-view': isInView }"
        @click.stop
        @submit.prevent="emit('answer')"
    >
        <label
            class="ask-label"
            :for="fieldId"
        >{{ label }}</label>
        <span
            v-if="bounds !== ''"
            class="ask-bounds"
        >
            {{ bounds }}
        </span>
        <input
            :id="fieldId"
            ref="field"
            v-model="typed"
            class="ask-input"
            type="text"
            :inputmode="inputmode ?? undefined"
            autocomplete="off"
            :autocapitalize="isVerbatim ? 'off' : undefined"
            :autocorrect="isVerbatim ? 'off' : undefined"
            :spellcheck="isVerbatim ? false : undefined"
            :maxlength="maxlength"
            :placeholder="placeholder"
            :aria-describedby="note === null ? undefined : noteId"
            @keydown.enter.prevent="emit('answer')"
        >
        <span
            v-if="note !== null"
            :id="noteId"
            class="ask-note"
            :class="{ refused: !isTaken }"
            aria-live="polite"
        >{{ note }}</span>
        <button
            class="ask-button stage-button"
            type="submit"
            :disabled="!isTaken"
        >{{ confirmLabel }}</button>
    </form>
</template>

<style scoped>
.ask {
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  display: grid;
  justify-items: center;
  gap: 24px;
  padding: 40px 72px;
  border: 2px solid rgb(120 220 255 / 0.4);
  border-radius: 20px;
  background: rgb(8 10 16 / 0.9);
  font-size: calc(38px * var(--text-scale, 1));
}

/* Along the foot of the framed view, over its floor, in one row. */
.ask.in-view {
  top: auto;
  bottom: calc(100% - var(--view-top) - var(--view-height) + 16px);
  transform: translateX(-50%);
  grid-auto-flow: column;
  align-items: center;
  gap: 20px;
  padding: 16px 32px;
  font-size: calc(30px * var(--text-scale, 1));
}

.ask-label {
  font: 600 1em/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.ask-bounds,
.ask-note {
  font: 0.6em/1.3 system-ui, sans-serif;
  color: #a3acbb;
}

.ask-note.refused {
  color: #ffb4a8;
}

.ask-input {
  width: 14em;
  padding: 12px 20px;
  border: 2px solid rgb(120 220 255 / 0.5);
  border-radius: 10px;
  background: #05070c;
  font: 1em/1.3 Gelasio, Georgia, serif;
  color: #f2f4f8;
  text-align: center;
  user-select: text;
  -webkit-user-select: text;
}

/* Focused, the field glows as a chosen option does, rather than taking the browser's square ring. */
.ask-input:focus,
.ask-input:focus-visible {
  outline: none;
  border-color: #9eeaff;
  box-shadow: 0 0 24px rgb(0 200 255 / 0.25);
}

.ask-button {
  padding: 10px 40px;
  font: 0.7em/1.2 system-ui, sans-serif;
}

.ask-button:hover,
.ask-button:focus-visible {
  outline: none;
  border-color: #9eeaff;
}

/* A ring around the button, as bright as the field's border, tells it holds the focus. */
.ask-button:focus-visible {
  box-shadow: 0 0 0 3px #9eeaff;
}

.ask-button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
