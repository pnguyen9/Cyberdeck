<script setup lang="ts">
import { useMessages } from '@cyberdeck/stage'
import { useTemplateRef } from 'vue'
import { libraryMessages } from '../i18n/libraryMessages'
import ActionRow from './ActionRow.vue'

/** A question asked before what cannot be undone: its answers, then Cancel, the button that changes nothing. */
defineProps<{ question: string }>()
const emit = defineEmits<{ cancel: [] }>()

const text = useMessages(libraryMessages)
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
            >{{ text.cancel }}</button>
        </ActionRow>
    </div>
</template>

<style scoped>
.confirmation p {
  margin: 12px 0 0;
}
</style>
