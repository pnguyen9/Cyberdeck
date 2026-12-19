<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { StageCatalog, StageState } from '@cyberdeck/core'
import type { Scheduler } from '../ports/timers'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../shared/textboxLayout'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { coverStyle, musicUrlOf } from '../player/stageLayers'
import type { StageAnimation, StageEffectTarget } from '../player/stageEffects'
import StageView from './StageView.vue'
import MusicPlayer from './MusicPlayer.vue'

/**
 * The stage under the text: its scene, then what the slot holds above it, then the cover a fade
 * draws over both, the flash of an effect, and the music.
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
    /** The foe a choice on cards highlights on the stage. */
    targetedCharacterId?: string | null
}>()

const { elements } = usePlayerSurroundings()
const sceneElement = useTemplateRef<HTMLElement>('scene')
const flashElement = useTemplateRef<HTMLElement>('flash')
const musicUrl = computed(() => musicUrlOf(props.stage, props.catalog))
const cover = computed(() => coverStyle(props.stage))

const stageView = useTemplateRef<InstanceType<typeof StageView>>('stageView')

const layerElements = { scene: sceneElement, flash: flashElement }

defineExpose({
    /** Plays an effect's animation on a layer, the scene shaken or the flash over it, or on the character it is aimed at. */
    animate(target: StageEffectTarget, animation: StageAnimation) {
        if ('characterId' in target) {
            stageView.value?.animateCharacter(target.characterId, animation)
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
        :style="{ width: `${STAGE_WIDTH}px`, height: `${STAGE_HEIGHT}px`, scale: 1 / interfaceScale }"
    >
        <StageView
            ref="stageView"
            :stage="drawn"
            :catalog="catalog"
            :scheduler="scheduler"
            :targeted-character-id="targetedCharacterId"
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
        :url="musicUrl"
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

.cover {
  transition-property: opacity, background;
  transition-timing-function: ease-in-out;
}

.flash {
  opacity: 0;
}
</style>
