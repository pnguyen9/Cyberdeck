<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import { useStageMessages } from '../i18n/messages'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import type { KeyUse } from '../input/keyUse'
import DungeonMapTiles from './DungeonMapTiles.vue'
import OverlayPanel from './OverlayPanel.vue'

/**
 * The dungeon map, full screen over a walk: the name of the dungeon as its heading, or "Dungeon map" for a dungeon
 * without one, the panel itself named "Dungeon map" for screen readers; the squares seen from above around the party
 * under it, the same in words below, and the map of the routes explored one tab away when the application offers it.
 *
 * `showsKeys`: the close button shows its key, as the player's settings ask.
 */
const props = defineProps<{
    drawing: DungeonMapDrawing
    /** The dungeon's name as players read it: the floor, the place. */
    placeName: string
    summary: string
    isRoutesMapOffered: boolean
    showsKeys?: boolean
    pressKey: (code: string) => KeyUse
}>()
const emit = defineEmits<{ close: []; routes: [] }>()
const messages = useStageMessages()
const map = useTemplateRef<HTMLElement>('map')
const heading = computed(() => props.placeName === '' ? messages.value.player.dungeonMap : props.placeName)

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
                    id="dungeon-map-place"
                    class="tab current place-name"
                    aria-current="page"
                >{{ heading }}</h2>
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
            aria-labelledby="dungeon-map-place"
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
  gap: 32px;
}

/* The heading of the map shown, as large as the other panels' titles; the routes map beside it, a button. */
.tab {
  margin: 0;
  font: 600 48px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

.routes-tab {
  flex: none;
  padding: 10px 24px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 8px;
  background: transparent;
  font-size: 26px;
  font-weight: 400;
  color: #7b8597;
  cursor: pointer;
}

.routes-tab:hover,
.routes-tab:focus-visible {
  color: #9eeaff;
}

/* The dungeon's name, as over the walk's message box, cut short before the routes map's button. */
.place-name {
  min-width: 0;
  overflow: hidden;
  font-family: Gelasio, Georgia, serif;
  font-variant: small-caps;
  letter-spacing: 0.04em;
  color: #e8c68e;
  white-space: nowrap;
  text-overflow: ellipsis;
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
