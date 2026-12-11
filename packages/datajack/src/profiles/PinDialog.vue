<script setup lang="ts">
import { useAboutApp, useBackdropClose, useMediaQueries, useMessages, useSystemFacts } from '@cyberdeck/stage'
import { onMounted, useTemplateRef } from 'vue'
import { pinMessages } from '../i18n/pinMessages'
import { usePageTime } from '../pageTime'
import { createBrowserPinScreen } from '../platform/browserPinScreen'
import type { PinPurpose } from './pinAsk'
import { PIN_LENGTH, type ProfileLocks } from './profileLocks'
import { usePinDialog } from './usePinDialog'

/**
 * The PIN of a profile, over the screen. It is entered to open the profile or to let an action on
 * its data go on, or it is chosen, changed or removed. It is typed on the keyboard, or on the
 * dialog's digits for a tablet. OK or Enter sends it.
 */
const props = defineProps<{ locks: ProfileLocks; profile: { id: string; name: string }; purpose: PinPurpose }>()
const emit = defineEmits<{ done: [message: string | null]; close: [] }>()
const text = useMessages(pinMessages)
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const input = useTemplateRef<HTMLInputElement>('input')
const backdrop = useBackdropClose(dialog)
const { now, scheduler } = usePageTime()

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const pin = usePinDialog({
    locks: props.locks,
    profile: props.profile,
    purpose: props.purpose,
    messages: () => text.value,
    now,
    scheduler,
    isDesktop: useAboutApp()?.howItRuns === 'desktop',
    operatingSystem: useSystemFacts().operatingSystem,
    hasCoarsePointer: useMediaQueries()('(pointer: coarse)')?.matches === true,
    screen: createBrowserPinScreen({ dialog: () => dialog.value, field: () => input.value }),
    done: message => emit('done', message),
})
const { step, entry, errorMessage, isChecking, isBlocked, canSubmit, waitEnds, countdown } = pin
const { title, hint, fieldLabel, waitMessage, forgotText, inputMode } = pin
const { begin, press, eraseDigit, close, submit } = pin

onMounted(pin.open)

/**
 * The field shows only the digits kept. A letter typed leaves them unchanged, so nothing would draw
 * the field again: it is set here.
 */
function type(field: HTMLInputElement) {
    pin.type(field.value)
    field.value = entry.value
}

function onCancel(event: Event) {
    if (isChecking.value) {
        event.preventDefault()
    }
}

function onBackdropClick(event: MouseEvent) {
    if (!isChecking.value) {
        backdrop.onClick(event)
    }
}
</script>

<template>
    <dialog
        ref="dialog"
        class="pin-dialog"
        aria-labelledby="pin-title"
        aria-describedby="pin-hint"
        @close="emit('close')"
        @cancel="onCancel"
        @pointerdown="backdrop.onPointerDown"
        @click="onBackdropClick"
        @keydown.stop
    >
        <h2 id="pin-title">{{ title }}</h2>
        <p
            id="pin-hint"
            class="hint"
        >{{ hint }}</p>

        <div
            v-if="step === 'choice'"
            class="actions stacked"
        >
            <button
                type="button"
                class="button primary"
                @click="begin('change')"
            >{{ text.change }}</button>
            <button
                type="button"
                class="button danger"
                @click="begin('remove')"
            >{{ text.remove }}</button>
            <button
                type="button"
                class="button"
                @click="close"
            >{{ text.cancel }}</button>
        </div>

        <form
            v-else
            class="pin-form"
            @submit.prevent="submit"
        >
            <label class="pin-field">
                <span>{{ fieldLabel }}</span>
                <!-- A text field shown as dots, not a password one: browsers then offer no password to save. -->
                <input
                    ref="input"
                    :key="step"
                    class="pin-input"
                    :value="entry"
                    type="text"
                    :inputmode="inputMode"
                    pattern="[0-9]*"
                    :maxlength="PIN_LENGTH"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    :disabled="isBlocked"
                    :aria-invalid="errorMessage !== null"
                    aria-describedby="pin-problem"
                    @input="type($event.target as HTMLInputElement)"
                >
            </label>
            <div
                class="keypad"
                role="group"
                :aria-label="text.digits"
            >
                <button
                    v-for="digit in DIGITS"
                    :key="digit"
                    type="button"
                    class="key"
                    :disabled="isBlocked"
                    @click="press(digit)"
                >{{ digit }}</button>
                <button
                    type="button"
                    class="key"
                    :aria-label="text.eraseDigit"
                    :title="text.eraseDigit"
                    :disabled="isBlocked || entry === ''"
                    @click="eraseDigit"
                >⌫</button>
                <button
                    type="button"
                    class="key"
                    :disabled="isBlocked"
                    @click="press('0')"
                >0</button>
                <button
                    type="submit"
                    class="key confirm"
                    :disabled="!canSubmit"
                >{{ text.confirm }}</button>
            </div>
            <div id="pin-problem">
                <template v-if="waitEnds !== null">
                    <p
                        class="error"
                        role="status"
                    >{{ waitMessage }}</p>
                    <p
                        class="countdown"
                        aria-hidden="true"
                    >{{ countdown }}</p>
                </template>
                <p
                    v-else-if="errorMessage !== null"
                    class="error"
                    role="alert"
                >{{ errorMessage }}</p>
            </div>
            <details
                v-if="forgotText !== null"
                class="forgot"
            >
                <summary>{{ text.forgot }}</summary>
                <p>{{ forgotText }}</p>
            </details>
            <div class="actions">
                <button
                    type="button"
                    class="button"
                    :disabled="isChecking"
                    @click="close"
                >{{ text.cancel }}</button>
            </div>
        </form>
    </dialog>
</template>

<style scoped>
.pin-dialog {
  box-sizing: border-box;
  width: min(360px, calc(100vw / var(--interface-scale, 1) - 32px));
  max-height: calc(100vh / var(--interface-scale, 1) - 32px);
  padding: 20px 24px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 10px;
  background: var(--look-ground);
  font: 15px/1.5 var(--look-font);
  color: var(--look-text);
}

.pin-dialog::backdrop {
  background: rgb(0 0 0 / 0.6);
}

h2 {
  margin: 0;
  font-size: 22px;
  color: var(--look-accent);
}

.hint {
  margin: 4px 0 16px;
  color: var(--look-soft);
}

.pin-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pin-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pin-field > span {
  font-size: 14px;
  color: var(--look-soft);
}

.pin-input {
  box-sizing: border-box;
  width: 100%;
  padding: 8px 10px;
  border: var(--look-control-border);
  border-radius: 6px;
  background: var(--look-surface);
  font: 600 24px/1.2 var(--look-font);
  letter-spacing: 0.5em;
  text-align: center;
  color: inherit;
  -webkit-text-security: disc;
}

.keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.key {
  min-height: 48px;
  border: var(--look-control-border);
  border-radius: 6px;
  background: var(--look-surface);
  font: 600 20px/1 var(--look-font);
  color: var(--look-text);
  cursor: pointer;
  touch-action: manipulation;
}

.key.confirm {
  font-size: 16px;
  border-color: var(--look-accent);
  color: var(--look-accent);
}

.key:hover:not(:disabled) {
  border-color: var(--look-accent);
}

.key:disabled {
  opacity: 0.5;
  cursor: default;
}

.error {
  margin: 0;
  color: var(--look-error);
}

.countdown {
  margin: 4px 0 0;
  font: 600 20px/1.2 var(--look-font);
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--look-soft);
}

.forgot {
  font-size: 14px;
  color: var(--look-soft);
}

.forgot summary {
  width: fit-content;
  cursor: pointer;
}

.forgot p {
  margin: 4px 0 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

/* The choice of what to do with a PIN, one button under the other: long labels do not wrap badly. */
.actions.stacked {
  flex-direction: column;
  align-items: stretch;
}

.pin-dialog :focus-visible {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}
</style>
