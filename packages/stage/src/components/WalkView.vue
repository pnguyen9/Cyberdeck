<script setup lang="ts">
import type { GaugePlace, WalkCommand } from '@cyberdeck/core'
import { computed } from 'vue'
import FramedView from './FramedView.vue'
import DungeonCornerMap from './DungeonCornerMap.vue'
import WalkPlacePanel from './WalkPlacePanel.vue'
import type { DungeonMapDrawing } from '../player/dungeonMapDrawing'
import { useStageMessages } from '../i18n/messages'
import type { SceneMotion, ShownScene } from '../player/useSceneMotion'
import type { WalkScene } from '../player/walkScene'
import type { WalkPlaceShown } from '../player/useWalkPlace'
import { SKETCH_HEIGHT, SKETCH_WIDTH } from '../player/wallSketch'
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
const emit = defineEmits<{ press: [command: WalkCommand]; menu: []; settled: [motionClass: string | null] }>()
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
const menuTitle = computed(() => padTitle(messages.value.player.walkMenu, keys.value.walkMenu, messages.value.player))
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
            />
        </template>
        <template #scene="{ scene }">
            <img
                v-if="scene.pictureUrl !== null"
                class="walk-picture"
                :src="scene.pictureUrl"
                alt=""
            >
            <template v-else>
                <img
                    v-if="scene.backdropUrl !== null"
                    class="walk-backdrop"
                    :src="scene.backdropUrl"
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
                </svg>
                <div
                    v-if="scene.backdropUrl === null"
                    class="walk-gloom"
                />
                <template
                    v-for="layer in scene.layers"
                    :key="layer.id"
                >
                    <img
                        v-if="layer.kind === 'piece'"
                        class="walk-piece"
                        :class="{ mirrored: layer.isMirrored, fading: layer.light < 1 }"
                        :style="{ '--light': layer.light }"
                        :src="layer.url"
                        alt=""
                    >
                    <svg
                        v-else-if="layer.kind === 'sketch'"
                        class="walk-sketch walk-piece"
                        :class="{ fading: layer.light < 1 }"
                        :style="{ '--light': layer.light }"
                        :viewBox="`0 0 ${SKETCH_WIDTH} ${SKETCH_HEIGHT}`"
                        preserveAspectRatio="none"
                    >
                        <polygon
                            v-for="shape in layer.shapes"
                            :key="shape.id"
                            :class="[shape.kind, { door: shape.isDoor }]"
                            :style="{ '--depth': shape.depth }"
                            :points="shape.points"
                        />
                    </svg>
                    <div
                        v-else
                        class="walk-standing"
                        :class="{ fading: layer.light < 1 }"
                        :style="{
                            '--light': layer.light,
                            left: `${layer.box.left}%`,
                            top: `${layer.box.top}%`,
                            width: `${layer.box.width}%`,
                            height: `${layer.box.height}%`,
                        }"
                    >
                        <img
                            v-if="layer.url !== null"
                            :src="layer.url"
                            alt=""
                        >
                        <span
                            v-else
                            class="walk-standing-name"
                        >{{ layer.name }}</span>
                    </div>
                </template>
            </template>
            <div
                v-if="scene.darkness > 0"
                class="walk-dark"
                :style="{ opacity: scene.darkness }"
            />
        </template>
    </FramedView>
</template>

<style scoped>
.walk-picture,
.walk-backdrop,
.walk-piece,
.walk-sketch {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.walk-backdrop,
.walk-piece,
.walk-sketch {
  position: absolute;
  inset: 0;
}

.walk-piece.mirrored {
  transform: scaleX(-1);
}

/* The engine's sketch, in the colours of a cellar: dark earth, brown stone darkening with distance, oak doors. */
.ceiling {
  fill: #17110c;
}

.floor {
  fill: #2a2018;
}

/*
 * Too dark to see: the darkness closes in around the party, the walls beside it dimly made out at the edges, nothing
 * past them.
 */
.walk-dark {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 90% 85% at 50% 50%, rgb(3 2 1 / 0.97) 30%, rgb(3 2 1 / 0.62) 75%, rgb(3 2 1 / 0.4) 100%);
}

/* Beyond sight, the far middle of the view sinks into the dark. */
.walk-gloom {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 30% 30% at 50% 50%, #050302 40%, rgb(5 3 2 / 0) 100%);
}

/* The square past sight, which only a little light reaches, drawn as dim as that light. */
.fading {
  filter: brightness(var(--light));
}

.walk-sketch polygon {
  --stone: #7a6450;
  --shade: calc(var(--depth, 0) * 17%);

  stroke: rgb(24 16 10 / 0.9);
  stroke-width: 4;
  stroke-linejoin: round;
}

.side {
  fill: color-mix(in srgb, #0c0906 var(--shade), color-mix(in srgb, var(--stone) 85%, #000));
}

.front {
  fill: color-mix(in srgb, #0c0906 var(--shade), var(--stone));
}

polygon.door {
  fill: color-mix(in srgb, #0c0906 var(--shade), #6e4424);
  stroke: rgb(40 22 8 / 0.95);
}

/* A picture standing in a square, its foot on the floor; while it has no file, its name on a plate. */
.walk-standing {
  position: absolute;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.walk-standing img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
}

.walk-standing-name {
  margin-bottom: 8%;
  padding: 0.2em 0.6em;
  border: 2px solid #8a6a48;
  border-radius: 6px;
  background: rgb(20 14 9 / 0.85);
  font: 28px/1.2 Gelasio, Georgia, serif;
  color: #f0dcc0;
}
</style>
