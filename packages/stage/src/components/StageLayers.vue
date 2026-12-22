<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { StageCatalog, StageState } from '@cyberdeck/core'
import type { Scheduler } from '../ports/timers'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../shared/textboxLayout'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { coverStyle, musicHeardOf, sceneStyle } from '../player/stageLayers'
import type { ViewWindow } from '../player/framedLayout'
import type { StageAnimation, StageEffectTarget } from '../player/stageEffects'
import type { PictureTargets } from '../player/useCardTargets'
import StageView from './StageView.vue'
import MusicPlayer from './MusicPlayer.vue'

/**
 * The stage under the text: its scene, then what the slot holds above it, then the cover a fade
 * draws over both, the flash of an effect, and the music. During a walk or a street, the scene is drawn inside the
 * framed view's window, its characters over the view.
 */
const props = defineProps<{
    /** What the scene draws, which a fade to the cover holds back until covered. */
    drawn: StageState
    /** The stage as it stands, which gives the cover and the music. */
    stage: StageState
    catalog: StageCatalog
    scheduler: Scheduler
    /** The interface's scale, which the scene undoes to keep the stage at its size. */
    interfaceScale: number
    musicVolume: number
    /** The foes a choice on cards offers, whose pictures take a click, and the one a red rectangle surrounds. */
    pictureTargets: PictureTargets
    /** The framed view's window the scene is drawn in, during a walk or a street. Null for the whole stage. */
    viewWindow?: ViewWindow | null
}>()
/** `pick`: a foe's picture offered was clicked, by its card's key; `point`: the pointer came over one, or left it (null). */
const emit = defineEmits<{ pick: [key: string]; point: [key: string | null] }>()

const { elements } = usePlayerSurroundings()
const sceneElement = useTemplateRef<HTMLElement>('scene')
const flashElement = useTemplateRef<HTMLElement>('flash')
const music = computed(() => musicHeardOf(props.stage, props.catalog))
const cover = computed(() => coverStyle(props.stage))
const sceneLayout = computed(() => sceneStyle(props.interfaceScale, props.viewWindow ?? null))

const stageView = useTemplateRef<InstanceType<typeof StageView>>('stageView')

const layerElements = { scene: sceneElement, flash: flashElement }

defineExpose({
    /** Plays an effect's animation on a layer, the scene shaken or the flash over it, or on the character it is aimed at. */
    animate(target: StageEffectTarget, animation: StageAnimation) {
        if ('characterId' in target) {
            stageView.value?.animateCard(target, animation)
            return
        }
        const element = layerElements[target.layer].value

        if (element !== null) {
            void elements.animate(element, animation)
        }
    },
})
</script>

<template>
    <div
        ref="scene"
        class="scene"
        :class="{ framed: viewWindow != null }"
        :style="{ width: `${STAGE_WIDTH}px`, height: `${STAGE_HEIGHT}px`, ...sceneLayout }"
    >
        <StageView
            ref="stageView"
            :stage="drawn"
            :catalog="catalog"
            :scheduler="scheduler"
            :picture-targets="pictureTargets"
            :foes-in-view="viewWindow != null"
            @pick="emit('pick', $event)"
            @point="emit('point', $event)"
        />
    </div>
    <slot />
    <div
        class="cover"
        :style="cover"
    />
    <div
        ref="flash"
        class="flash"
    />
    <MusicPlayer
        :music="music"
        :volume="musicVolume"
    />
</template>

<style scoped>
.scene,
.cover,
.flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/*
 * The whole stage, drawn back to its size within the interface's smaller one. Its own layer: the
 * depth of characters orders them among themselves, never above the text or the menu.
 */
.scene {
  isolation: isolate;
  transform-origin: 0 0;
}

/*
 * Inside the framed view's window: what goes past its edges, a character walking in, is hidden. The view shows through
 * where the stage would draw its background.
 */
.scene.framed {
  overflow: hidden;
}

.scene.framed :deep(.background) {
  visibility: hidden;
}

/* The colour a cut or a fade between backgrounds shows through, laid inline on the stage, gives way to the view too. */
.scene.framed :deep(.stage) {
  background: none !important;
}

.cover {
  transition-property: opacity, background;
  transition-timing-function: ease-in-out;
}

.flash {
  opacity: 0;
}
</style>
