<script setup lang="ts" generic="Value extends string | number">
import type { SettingChoice } from '../settings/useSettingsPanel'

/** A setting's choices as a row of buttons, one of them chosen (`chosen`). */
defineProps<{ label: string; choices: readonly SettingChoice<Value>[]; chosen: Value }>()
const emit = defineEmits<{ choose: [value: Value] }>()
</script>

<template>
    <div
        class="choices"
        role="radiogroup"
        :aria-label="label"
    >
        <button
            v-for="choice in choices"
            :key="choice.value"
            class="choice-button"
            role="radio"
            :class="{ active: chosen === choice.value }"
            :aria-checked="chosen === choice.value"
            @click="emit('choose', choice.value)"
        >
            {{ choice.label }}
        </button>
    </div>
</template>

<style scoped>
.choices {
  display: flex;
  gap: 12px;
}
</style>
