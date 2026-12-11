<script setup lang="ts">
import { useTemplateRef } from 'vue'
import ActionRow from './ActionRow.vue'

/**
 * A question asked before what cannot be undone: its answers, then Cancel, the button that changes
 * nothing. Under what it is about, it leaves a space above itself; first in its place, none.
 */
defineProps<{ question: string; cancelLabel: string }>()
const emit = defineEmits<{ cancel: [] }>()

const cancelButton = useTemplateRef<HTMLElement>('cancelButton')

defineExpose({ cancelButton: () => cancelButton.value ?? undefined })
</script>

<template>
    <div class="confirmation">
        <p>{{ question }}</p>
        <ActionRow>
            <slot />
            <button
                ref="cancelButton"
                class="button"
                @click="emit('cancel')"
            >{{ cancelLabel }}</button>
        </ActionRow>
    </div>
</template>

<style scoped>
.confirmation:not(:first-child) {
  margin-top: 12px;
}

.confirmation p {
  margin: 0;
}
</style>
