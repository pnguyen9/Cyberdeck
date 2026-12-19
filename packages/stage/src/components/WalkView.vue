<script setup lang="ts">
import type { GaugePlace, WalkCommand } from '@cyberdeck/core'
import { computed } from 'vue'
import FramedView from './FramedView.vue'
import DungeonCornerMap from './DungeonCornerMap.vue'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import { useStageMessages } from '../i18n/messages'
import type { SceneMotion, ShownScene } from '../player/useSceneMotion'
import type { WalkScene } from '../player/useWalk'
import { SKETCH_HEIGHT, SKETCH_WIDTH } from '../player/walkSight'

/**
 * A walk through a dungeon: the framed view ahead above a message box, and the four movement buttons, which stay on
 * screen from step to step and take no press while a move's slide, turn or shake plays.
 */
defineProps<{
    /** The view from where the party stands, and while a move plays, the one it left. */
    scenes: readonly ShownScene<WalkScene>[]
    motion: SceneMotion | null
    isMoving: boolean
    /** What the last move did. */
    caption: string
    /** The small map in a corner of the stage, when the dungeon asks for one. */
    cornerMap: { drawing: DungeonMapDrawing; place: GaugePlace } | null
}>()
const emit = defineEmits<{ press: [command: WalkCommand] }>()
const messages = useStageMessages()

/** The pad's buttons, each at its place: forward above, turns at the sides, back below. */
const buttons = computed(() => {
    const labels = messages.value.player.walkCommands

    return [
        { command: 'forward', glyph: '▲', label: labels.forward },
        { command: 'turnLeft', glyph: '↶', label: labels.turnLeft },
        { command: 'turnRight', glyph: '↷', label: labels.turnRight },
        { command: 'back', glyph: '▼', label: labels.back },
    ] as const
})
</script>

<template>
    <FramedView
        class="walk"
        :scenes="scenes"
        :motion="motion"
        :is-held="isMoving"
        :caption="caption"
        :buttons="buttons"
        :pad-label="messages.player.walkButtons"
        @press="emit('press', $event)"
    >
        <template #beside>
            <DungeonCornerMap
                v-if="cornerMap !== null"
                :drawing="cornerMap.drawing"
                :place="cornerMap.place"
            />
        </template>
        <template #scene="{ scene }">
            <img
                v-if="scene.pictureUrl !== null"
                class="walk-picture"
                :src="scene.pictureUrl"
                alt=""
            >
            <svg
                v-else
                class="walk-sketch"
                :viewBox="`0 0 ${SKETCH_WIDTH} ${SKETCH_HEIGHT}`"
                preserveAspectRatio="none"
            >
                <rect
                    class="ceiling"
                    :width="SKETCH_WIDTH"
                    :height="SKETCH_HEIGHT / 2"
                />
                <rect
                    class="floor"
                    :y="SKETCH_HEIGHT / 2"
                    :width="SKETCH_WIDTH"
                    :height="SKETCH_HEIGHT / 2"
                />
                <polygon
                    v-for="shape in scene.shapes"
                    :key="shape.id"
                    :class="[shape.kind, { door: shape.isDoor }]"
                    :points="shape.points"
                />
            </svg>
        </template>
    </FramedView>
</template>

<style scoped>
.walk-picture,
.walk-sketch {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ceiling {
  fill: #0b0f18;
}

.floor {
  fill: #141821;
}

.walk-sketch polygon {
  stroke: rgb(158 234 255 / 0.7);
  stroke-width: 3;
  stroke-linejoin: round;
}

.side {
  fill: #263049;
}

.front {
  fill: #2f3a57;
}

.far {
  fill: #1a2133;
}

polygon.door {
  fill: #4a3220;
  stroke: rgb(255 210 150 / 0.8);
}
</style>
