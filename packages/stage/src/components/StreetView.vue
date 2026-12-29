<script setup lang="ts">
import type { WalkCommand } from '@cyberdeck/core'
import { computed, useTemplateRef } from 'vue'
import FramedView from './FramedView.vue'
import { useStageMessages } from '../i18n/messages'
import type { SceneMotion, ShownScene } from '../player/useSceneMotion'
import type { StreetBuilding } from '../player/useStreet'
import type { Bindings } from '../input/bindings'
import { useActionKeys } from '../input/useKeyName'
import { padButtons } from '../player/padButtons'

/**
 * A choice shown as a street: the building faced, framed like the view of a walk, its sign under it, the message box
 * below, and the buttons beside it that turn to the buildings on either side and go in. A building without a picture
 * is drawn by the engine, its value written over its door.
 */
const props = defineProps<{
    /** The building faced, and while a turn plays, the one left. */
    scenes: readonly ShownScene<StreetBuilding>[]
    motion: SceneMotion | null
    /** A turn plays, or the staging after a pick, on a street whose buttons stay. */
    isHeld: boolean
    caption: string
    /** The player's inputs, whose keys the buttons' tooltips name, and whether the buttons show them too. */
    bindings: Bindings
    showsKeys: boolean
    /** The game's looks for its text box, which the message box takes too. */
    boxClasses: readonly string[]
    boxFrame: string | null
}>()
const emit = defineEmits<{ press: [command: WalkCommand]; settled: [motionClass: string | null] }>()
const messages = useStageMessages()
const keys = useActionKeys(() => props.bindings)

/** The pad's buttons: going in above, the turns at the sides. */
const buttons = computed(() => {
    const labels = messages.value.player.streetCommands

    return padButtons({ forward: labels.forward, turnLeft: labels.turnLeft, turnRight: labels.turnRight }, action => keys.value[action], messages.value.player)
})
const framedView = useTemplateRef<{ messageBox: () => HTMLElement | undefined }>('framedView')

defineExpose({
    /** The message box under the view, which the layout measures: undefined while it is not drawn. */
    messageBox: () => framedView.value?.messageBox(),
})
</script>

<template>
    <FramedView
        ref="framedView"
        class="street"
        :scenes="scenes"
        :motion="motion"
        :is-held="isHeld"
        :caption="caption"
        :buttons="buttons"
        :pad-label="messages.player.streetButtons"
        :shows-keys="showsKeys"
        :box-classes="boxClasses"
        :box-frame="boxFrame"
        @press="emit('press', $event)"
        @settled="emit('settled', $event)"
    >
        <template #scene="{ scene }">
            <img
                v-if="scene.pictureUrl !== null"
                class="street-picture"
                :src="scene.pictureUrl"
                alt=""
            >
            <svg
                v-else
                class="street-sketch"
                viewBox="0 0 1600 900"
                preserveAspectRatio="xMidYMid slice"
            >
                <rect
                    class="sky"
                    width="1600"
                    height="900"
                />
                <rect
                    class="cobbles"
                    y="760"
                    width="1600"
                    height="140"
                />
                <polygon
                    class="roof"
                    points="340,260 800,70 1260,260"
                />
                <rect
                    class="front"
                    x="380"
                    y="260"
                    width="840"
                    height="500"
                />
                <rect
                    class="fascia"
                    x="420"
                    y="290"
                    width="760"
                    height="110"
                />
                <text
                    class="fascia-name"
                    x="800"
                    y="345"
                >{{ scene.valueWords }}</text>
                <rect
                    class="window"
                    x="440"
                    y="450"
                    width="220"
                    height="180"
                />
                <rect
                    class="window"
                    x="940"
                    y="450"
                    width="220"
                    height="180"
                />
                <rect
                    class="door"
                    x="710"
                    y="450"
                    width="180"
                    height="310"
                />
            </svg>
            <p class="street-sign">
                {{ scene.sign }}
            </p>
        </template>
    </FramedView>
</template>

<style scoped>
.street-picture,
.street-sketch {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.sky {
  fill: #121a2b;
}

.cobbles {
  fill: #2b2a2e;
}

.roof {
  fill: #5a2e24;
  stroke: #2a120c;
  stroke-width: 8;
}

.front {
  fill: #6b5844;
  stroke: #2e241a;
  stroke-width: 8;
}

.fascia {
  fill: #3a2616;
  stroke: rgb(214 170 110 / 0.7);
  stroke-width: 4;
}

.fascia-name {
  fill: #f2f4f8;
  font: bold 72px Gelasio, Georgia, serif;
  text-anchor: middle;
  dominant-baseline: central;
}

.window {
  fill: #ffcf7a;
  stroke: #2e241a;
  stroke-width: 10;
}

.door {
  fill: #4a3220;
  stroke: #2a1708;
  stroke-width: 10;
}

/* The building's sign, hung at the foot of the view: the option's text, as the player reads the choice, on more lines when wider than the view. */
.street-sign {
  position: absolute;
  bottom: 6%;
  left: 50%;
  margin: 0;
  transform: translateX(-50%);
  box-sizing: border-box;
  width: max-content;
  max-width: 92%;
  padding: 10px 36px;
  border: 3px solid #c9a46a;
  border-radius: 8px;
  background: rgb(43 28 16 / 0.92);
  font: calc(40px * var(--text-scale, 1))/1.2 Gelasio, Georgia, serif;
  color: #f7e6c4;
  text-align: center;
  overflow-wrap: break-word;
}
</style>
