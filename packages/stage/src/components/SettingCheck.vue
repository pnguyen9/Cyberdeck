<script setup lang="ts">
/** A setting turned on or off. */
defineProps<{ label: string; checked: boolean; disabled?: boolean }>()
const emit = defineEmits<{ change: [isOn: boolean] }>()
</script>

<template>
    <label class="check">
        <input
            type="checkbox"
            :checked="checked"
            :disabled="disabled"
            @change="emit('change', ($event.target as HTMLInputElement).checked)"
        >
        {{ label }}
    </label>
</template>

<style scoped>
.check {
  display: flex;
  align-items: center;
  gap: 12px;
}

.check input {
  width: 24px;
  height: 24px;
  accent-color: #9eeaff;
}
</style>
