<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { StageCatalog, StageState } from '@cyberdeck/core'
import type { Scheduler } from '../playback/timers'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../textboxLayout'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import { coverColour } from '../player/stageDrawing'
import { flashAnimation, shakeAnimation, type StageAnimation, type StageEffectCue } from '../player/stageEffects'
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
    lessMotion: boolean
    musicVolume: number
}>()

const { elements } = usePlayerSurroundings()
const sceneElement = useTemplateRef<HTMLElement>('scene')
const flashElement = useTemplateRef<HTMLElement>('flash')
const musicUrl = computed(() => props.stage.musicId === null ? null : props.catalog.musicUrl(props.stage.musicId))

function animateElement(element: HTMLElement | null, animation: StageAnimation) {
    if (element !== null) {
        void elements.animate(element, animation)
    }
}

defineExpose({
    /** Shakes the scene or flashes over it, as the story's cue asks. */
    playEffect(cue: StageEffectCue) {
        if (cue.type === 'shake') {
            const animation = shakeAnimation(cue, props.lessMotion)

            if (animation !== null) {
                animateElement(sceneElement.value, animation)
            }
        } else {
            animateElement(flashElement.value, flashAnimation(cue, props.lessMotion))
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
            :stage="drawn"
            :catalog="catalog"
            :scheduler="scheduler"
        />
    </div>
    <slot />
    <div
        class="cover"
        :style="{
            background: coverColour(stage.cover),
            opacity: stage.cover === null ? 0 : 1,
            transitionDuration: `${stage.coverFadeMs}ms`,
        }"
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
