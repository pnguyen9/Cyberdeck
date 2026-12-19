<script setup lang="ts">
import { useKeyName } from '../input/useKeyName'
import { useStageMessages } from '../i18n/messages'

/**
 * A panel over the whole stage: its title, or the `heading` slot in its place, a Close button, then the default slot.
 * The panel's padding and background come from `--overlay-padding` and `--overlay-background`, its top padding 48px or
 * more, to stay clear of the leave button.
 *
 * `title`: the panel's name, for screen readers and as its title. `titleId`: the title's id, for what it labels.
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
defineProps<{ title: string; titleId?: string; showsKeys?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const messages = useStageMessages()
const escapeKey = useKeyName('Escape')
</script>

<template>
    <div
        class="overlay"
        role="dialog"
        :aria-label="title"
        @click.stop
        @wheel.stop
    >
        <header class="overlay-header">
            <slot name="heading">
                <h2 :id="titleId">{{ title }}</h2>
            </slot>
            <button
                class="close-button"
                @click="emit('close')"
            >{{ messages.player.close }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
        </header>
        <slot />
    </div>
</template>

<style scoped>
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: var(--overlay-padding);
  /* Its heading clear of the leave button over the stage's top left corner. */
  padding-top: max(48px, var(--leave-button-clearance, 0px));
  background: var(--overlay-background);
  cursor: default;
}

.overlay-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 24px;
}

h2 {
  margin: 0;
  font: 600 48px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.close-button {
  padding: 10px 24px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 8px;
  background: #0e2a36;
  font: 26px/1.2 system-ui, sans-serif;
  color: #9eeaff;
  cursor: pointer;
}

kbd {
  margin-left: 8px;
  font: inherit;
  opacity: 0.6;
}
</style>
