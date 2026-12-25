<script setup lang="ts">
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/** The handle showing or hiding the side panel in a narrow window, at the window's right edge. */
defineProps<{
    shown: boolean
    /** Marked on the handle, the page being edited staying known while the panel is hidden. */
    isEditing?: boolean
    /** The keys doing the same. */
    keys: string
}>()
const emit = defineEmits<{ toggle: [] }>()
const text = useCyberdeckMessages('storyboard')
</script>

<template>
    <button
        class="panel-handle"
        :class="{ shown }"
        :aria-expanded="shown"
        :title="(shown ? text.togglePanel.hide : text.togglePanel.show)({ keys })"
        @click="emit('toggle')"
    >
        {{ shown ? '▸' : '◂' }}<span
            v-if="isEditing"
            class="handle-mark"
            :aria-label="text.pageBeingEdited"
        >✎</span>
    </button>
</template>

<style scoped>
/* In a wide window, the panel stays beside what it describes: its handle is not needed. */
@media (min-width: 1000px) {
  .panel-handle {
    display: none;
  }
}

/* Narrow, the handle slides the panel in from the right edge of the window, and moves with it. */
@media (max-width: 999px) {
  .panel-handle {
    position: fixed;
    top: 50%;
    right: 0;
    z-index: 21;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 6px;
    border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
    border-right: 0;
    border-radius: 8px 0 0 8px;
    background: var(--look-surface);
    font: inherit;
    color: var(--look-accent);
    cursor: pointer;
    transform: translateY(-50%);
    transition: right 0.2s ease;
  }

  .panel-handle.shown {
    right: min(380px, calc(100vw - 48px));
  }
}

.handle-mark {
  color: var(--look-gold);
}
</style>
