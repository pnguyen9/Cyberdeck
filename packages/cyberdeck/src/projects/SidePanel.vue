<script setup lang="ts">
/**
 * The storyboard's side panel. In a wide window it stays beside what it describes and follows the scroll; in a narrow
 * one it slides over it from the right edge while `shown`, by its handle (`SidePanelHandle`).
 */
defineProps<{ shown: boolean }>()
defineSlots<{ default: () => unknown }>()
</script>

<template>
    <aside
        class="side-panel"
        :class="{ shown }"
    >
        <slot />
    </aside>
</template>

<style scoped>
.side-panel {
  box-sizing: border-box;
  align-self: start;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
  overflow-wrap: anywhere;
}

@media (min-width: 1000px) {
  .side-panel {
    position: sticky;
    top: 12px;
    max-height: calc(100vh - 24px);
    overflow-y: auto;
  }
}

@media (max-width: 999px) {
  /* Stretched between the edges: aligned at the start, a fixed box would shrink to its content. */
  .side-panel {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    align-self: stretch;
    z-index: 20;
    width: min(380px, calc(100vw - 48px));
    overflow-y: auto;
    border-left: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
    border-radius: 0;
    box-shadow: -8px 0 24px rgb(0 0 0 / 0.45);
    transform: translateX(100%);
    visibility: hidden;
    transition: transform 0.2s ease, visibility 0s linear 0.2s;
  }

  .side-panel.shown {
    transform: none;
    visibility: visible;
    transition: transform 0.2s ease;
  }
}
</style>
