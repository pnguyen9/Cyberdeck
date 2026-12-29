<script setup lang="ts">
import type { GaugePlace, WalkCommand } from '@cyberdeck/core'
import { computed, useTemplateRef } from 'vue'
import FramedView from './FramedView.vue'
import DungeonView from './DungeonView.vue'
import DungeonCornerMap from './DungeonCornerMap.vue'
import WalkPlacePanel from './WalkPlacePanel.vue'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import { useStageMessages } from '../i18n/messages'
import type { SceneMotion, ShownScene } from '../player/useSceneMotion'
import type { WalkScene } from '../player/walkScene'
import type { WalkPlaceShown } from '../player/useWalkPlace'
import type { DungeonViews } from '../player/dungeonViews'
import type { Bindings } from '../input/bindings'
import { useActionKeys } from '../input/useKeyName'
import { padButtons, padTitle } from '../player/padButtons'

/**
 * A walk through a dungeon: the framed view ahead above a message box headed by the place's name and a compass, and the
 * four movement buttons, which stay on screen from step to step and take no press while a move's slide, turn or shake
 * plays. While a scene the walk plays goes on (a mark's, its menu's), the view stays, still, without either.
 */
const props = defineProps<{
    /** The view from where the party stands, and while a move plays, the one it left. */
    scenes: readonly ShownScene<WalkScene>[]
    /** What draws the views. */
    views: DungeonViews
    motion: SceneMotion | null
    isMoving: boolean
    /** What the last move did. */
    caption: string
    /** The small map in a corner of the stage, when the dungeon asks for one. */
    cornerMap: { drawing: DungeonMapDrawing; place: GaugePlace } | null
    /** The place's name and the compass. */
    place: WalkPlaceShown | null
    /** The walk has a menu, `, menu Camp`, which a button in the pad's corner opens. */
    hasMenu: boolean
    /** A scene the walk plays goes on: the view stays, without buttons or message box. */
    isStill: boolean
    /** The player's inputs, whose keys the buttons' tooltips name, and whether the Menu button shows its key too. */
    bindings: Bindings
    showsKeys: boolean
    /** The game's looks for its text box, which the message box takes too. */
    boxClasses: readonly string[]
    boxFrame: string | null
}>()
const emit = defineEmits<{ press: [command: WalkCommand]; menu: []; map: []; settled: [motionClass: string | null] }>()
const messages = useStageMessages()
const keys = useActionKeys(() => props.bindings)

/** The pad's buttons, each at its place: forward above, turns at the sides, back below. */
const buttons = computed(() => {
    const labels = messages.value.player.walkCommands

    return padButtons(
        { forward: labels.forward, turnLeft: labels.turnLeft, turnRight: labels.turnRight, back: labels.back },
        action => keys.value[action],
        messages.value.player,
    )
})
const mapTitle = computed(() => padTitle(messages.value.player.dungeonMap, keys.value.map, messages.value.player))
const menuTitle = computed(() => padTitle(messages.value.player.walkMenu, keys.value.walkMenu, messages.value.player))
const framedView = useTemplateRef<{ messageBox: () => HTMLElement | undefined }>('framedView')

defineExpose({
    /** The message box under the view, which the layout measures: undefined while it is not drawn. */
    messageBox: () => framedView.value?.messageBox(),
})
</script>

<template>
    <FramedView
        ref="framedView"
        class="walk"
        :scenes="scenes"
        :motion="motion"
        :is-held="isMoving"
        :caption="caption"
        :buttons="buttons"
        :pad-label="messages.player.walkButtons"
        :menu-label="hasMenu ? messages.player.walkMenu : null"
        :menu-title="menuTitle"
        :menu-key="showsKeys ? keys.walkMenu : ''"
        :shows-keys="showsKeys"
        :is-still="isStill"
        :box-classes="boxClasses"
        :box-frame="boxFrame"
        @press="emit('press', $event)"
        @settled="emit('settled', $event)"
        @menu="emit('menu')"
    >
        <template #place>
            <WalkPlacePanel
                v-if="place !== null"
                :place="place"
            />
        </template>
        <template #beside>
            <DungeonCornerMap
                v-if="cornerMap !== null"
                :drawing="cornerMap.drawing"
                :place="cornerMap.place"
                :title="mapTitle"
                @open="emit('map')"
            />
        </template>
        <template #scene="{ scene }">
            <DungeonView
                :scene="scene"
                :views="views"
            />
        </template>
    </FramedView>
</template>
