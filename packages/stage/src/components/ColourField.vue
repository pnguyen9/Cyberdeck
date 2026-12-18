<script setup lang="ts">
import { useId } from 'vue'
import { useColourField } from '../look/useColourField'
import { useStageMessages } from '../i18n/messages'

/** A colour picked from the system's picker, or typed as `#rrggbb` for those who would rather use the keyboard. */
const colour = defineModel<string>({ required: true })

defineProps<{ label: string }>()
const messages = useStageMessages()
const helpId = useId()
const { typed, isValid, pick, type, leave } = useColourField(colour)
</script>

<template>
    <div class="colour-field">
        <label class="picker">
            <input
                type="color"
                :value="colour"
                @input="pick(($event.target as HTMLInputElement).value)"
            >
            <span>{{ label }}</span>
        </label>
        <label class="typed">
            <span class="format">{{ messages.look.asHex }}</span>
            <input
                class="hex"
                :value="typed"
                :aria-label="messages.look.hexadecimal({ what: label })"
                :aria-invalid="!isValid"
                :aria-describedby="isValid ? undefined : helpId"
                maxlength="7"
                spellcheck="false"
                autocomplete="off"
                @input="type(($event.target as HTMLInputElement).value)"
                @blur="leave"
            >
        </label>
        <span
            v-if="!isValid"
            :id="helpId"
            class="invalid"
        >{{ messages.look.notHex }}</span>
    </div>
</template>

<style scoped>
.colour-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}

.picker,
.typed {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.format {
  font-size: 14px;
  color: var(--look-soft);
}

input[type='color'] {
  width: 36px;
  height: 28px;
  padding: 0;
  border: var(--look-control-border);
  border-radius: 4px;
  background: none;
  cursor: pointer;
}

.hex {
  width: 6.5em;
  padding: 3px 6px;
  border: var(--look-control-border);
  border-radius: 4px;
  background: var(--look-surface);
  font: 14px ui-monospace, monospace;
  color: var(--look-text);
}

.hex[aria-invalid='true'] {
  outline: 2px solid var(--look-error);
}

.invalid {
  flex-basis: 100%;
  font-size: 14px;
  color: var(--look-error);
}
</style>
