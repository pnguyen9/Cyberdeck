<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import { useStageMessages } from '../i18n/messages'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import type { KeyUse } from '../input/keyUse'
import DungeonMapTiles from './DungeonMapTiles.vue'
import OverlayPanel from './OverlayPanel.vue'

/**
 * The dungeon map, full screen over a walk: the squares seen from above around the party, the same in words below,
 * and the map of the routes explored one tab away when the application offers it.
 *
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
defineProps<{
    drawing: DungeonMapDrawing
    summary: string
    isRoutesMapOffered: boolean
    showsKeys?: boolean
    pressKey: (code: string) => KeyUse
}>()
const emit = defineEmits<{ close: []; routes: [] }>()
const messages = useStageMessages()
const map = useTemplateRef<HTMLElement>('map')

useDialogFocus(() => map.value)
</script>

<template>
    <OverlayPanel
        class="dungeon-map"
        :title="messages.player.dungeonMap"
        :shows-keys="showsKeys"
        @close="emit('close')"
        @keydown="(event: KeyboardEvent) => applyKeyUse(event, pressKey(event.code))"
    >
        <template #heading>
            <nav
                class="map-tabs"
                :aria-label="messages.player.mapTabs"
            >
                <h2
                    id="dungeon-map-title"
                    class="tab current"
                    aria-current="page"
                >{{ messages.player.dungeonMap }}</h2>
                <button
                    v-if="isRoutesMapOffered"
                    class="tab routes-tab"
                    @click="emit('routes')"
                >{{ messages.player.routesMap }}</button>
            </nav>
        </template>
        <div
            ref="map"
            class="map panel-focus"
            tabindex="0"
            aria-labelledby="dungeon-map-title"
            aria-describedby="dungeon-map-summary"
        >
            <DungeonMapTiles :drawing="drawing" />
        </div>
        <p
            id="dungeon-map-summary"
            class="summary"
        >{{ summary }}</p>
    </OverlayPanel>
</template>

<style scoped>
.dungeon-map {
  --overlay-padding: 48px 160px;
  --overlay-background: rgb(5 7 12 / 0.95);
}

.map-tabs {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.tab {
  margin: 0;
  padding: 8px 24px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 10px 10px 0 0;
  background: transparent;
  font: 600 32px/1.2 system-ui, sans-serif;
  color: #7b8597;
}

.tab.current {
  border-bottom-color: transparent;
  background: rgb(14 42 54 / 0.8);
  font-size: 40px;
  color: #9eeaff;
}

.routes-tab {
  cursor: pointer;
}

.routes-tab:hover,
.routes-tab:focus-visible {
  color: #9eeaff;
}

.map {
  flex: 1;
  min-height: 0;
  padding: 16px;
}

.summary {
  margin: 20px 0 0;
  font: calc(32px * var(--text-scale, 1))/1.4 Gelasio, Georgia, serif;
  color: #e6e9ef;
  text-align: center;
}
</style>
