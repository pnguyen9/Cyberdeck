<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import type { CloseUp } from '../player/useCloseUp'
import CardPortrait from './CardPortrait.vue'
import GaugeBar from './GaugeBar.vue'
import OverlayPanel from './OverlayPanel.vue'

/**
 * A card or a gauge clicked or tapped on the stage, large over it: its whole name, its picture and its bars with their
 * labels whole. A click or a tap anywhere closes it, as the close button and Escape do.
 */
defineProps<{ closeUp: CloseUp; showsKeys: boolean }>()
const emit = defineEmits<{ close: [event: MouseEvent] }>()
const block = useTemplateRef<HTMLElement>('block')

useDialogFocus(() => block.value)
</script>

<template>
    <OverlayPanel
        class="close-up"
        :title="closeUp.name"
        title-id="close-up-title"
        :shows-keys="showsKeys"
        @click="(event: MouseEvent) => emit('close', event)"
    >
        <div
            ref="block"
            class="block panel-focus"
            tabindex="0"
            role="group"
            aria-labelledby="close-up-title"
        >
            <CardPortrait
                v-if="closeUp.card !== null"
                :card="closeUp.card"
            />
            <div
                v-if="closeUp.gauges.length > 0"
                class="bars"
            >
                <GaugeBar
                    v-for="gauge in closeUp.gauges"
                    :key="gauge.counterId"
                    class="bar"
                    :gauge="gauge"
                />
            </div>
        </div>
    </OverlayPanel>
</template>

<style scoped>
.close-up {
  --overlay-padding: 48px 160px;
  --overlay-background: rgb(5 7 12 / 0.94);
}

.close-up :deep(h2) {
  min-width: 0;
  overflow-wrap: anywhere;
}

/* The picture beside the bars, both centred; what is longer than the screen scrolls. */
.block {
  flex: 1;
  display: flex;
  align-items: safe center;
  justify-content: center;
  gap: 48px;
  min-height: 0;
  overflow-y: auto;
}

.portrait {
  flex: 0 1 420px;
  height: min(100%, 520px);
  border-radius: 16px;
  --initial-size: 220px;
}

.bars {
  flex: 0 1 760px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
}

.bar :deep(.heading) {
  font-size: calc(40px * var(--text-scale, 1));
}
</style>
