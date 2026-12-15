<script setup lang="ts">
/** A setting set on a slider, its value written beside it (`valueText`). */
defineProps<{
    name: string
    label: string
    min: number
    max: number
    value: number
    valueText: string
    disabled?: boolean
}>()
const emit = defineEmits<{ change: [value: number] }>()
</script>

<template>
    <label class="setting">
        <span class="setting-name">{{ name }}</span>
        <input
            type="range"
            :min="min"
            :max="max"
            :value="value"
            :disabled="disabled"
            :aria-label="label"
            @input="emit('change', Number(($event.target as HTMLInputElement).value))"
        >
        <span class="setting-value">{{ valueText }}</span>
    </label>
</template>

<style scoped>
input[type='range'] {
  width: 100%;
  accent-color: #9eeaff;
}
</style>
