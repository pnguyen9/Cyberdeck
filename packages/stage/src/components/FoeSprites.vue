<script setup lang="ts">
import { usePlayerSurroundings } from '../player/playerSurroundings'
import type { StageAnimation } from '../player/stageEffects'
import type { PictureTargets } from '../player/useCardTargets'
import type { FoeSpriteShown } from '../player/useStageView'
import StagePicture from './StagePicture.vue'
import CharacterLayers from './CharacterLayers.vue'

/**
 * The foes' cards standing as sprites in a walk's or a street's view, on its floor: each fades in as its card enters
 * the row and out as it leaves, and the others glide to their new places. No fading or gliding with less motion. At a
 * choice on the foes' cards, the sprite of a card offered takes a click and the pointer as its card does; the keyboard
 * stays on the cards.
 */
defineProps<{
    foes: readonly FoeSpriteShown[]
    /** The cards offered at a choice on cards, and those whose sprites a red rectangle surrounds. */
    targets: PictureTargets
}>()
/** `pick`: a sprite offered was clicked, by its card's key; `point`: the pointer came over one, or left it (null). */
const emit = defineEmits<{ pick: [key: string]; point: [key: string | null] }>()
const { elements } = usePlayerSurroundings()

/** Each sprite's picture, by its card's key, for the shakes and flashes aimed at the card. */
const spriteElements = new Map<string, Element>()

function keepSprite(key: string, element: unknown) {
    if (element instanceof Element) {
        spriteElements.set(key, element)
    } else {
        spriteElements.delete(key)
    }
}

defineExpose({
    /** Plays a shake or a flash aimed at a foe's card on its sprite, when it stands in the view. */
    animate(key: string, animation: StageAnimation) {
        const element = spriteElements.get(key)

        if (element !== undefined) {
            void elements.animate(element, animation)
        }
    },
})
</script>

<template>
    <TransitionGroup
        tag="div"
        name="foe-sprite"
        class="foe-sprites"
    >
        <div
            v-for="foe in foes"
            :key="foe.key"
            class="foe-sprite"
            :data-foe-key="foe.key"
            :style="foe.style"
        >
            <div :ref="element => keepSprite(foe.key, element)">
                <CharacterLayers :layers="foe.layers">
                    <StagePicture
                        v-if="foe.imageUrl !== null"
                        class="sprite"
                        :url="foe.imageUrl"
                        :alt="foe.pictureName"
                    />
                    <div
                        v-else
                        class="silhouette"
                    >
                        <span class="label">{{ foe.placeholderLabel }}</span>
                        {{ foe.initial }}
                    </div>
                    <div
                        v-if="targets.markedKeys.includes(foe.key)"
                        class="target-mark"
                        :style="foe.targetStyle"
                    />
                    <button
                        v-if="targets.keys.includes(foe.key)"
                        class="target"
                        :style="foe.targetStyle"
                        tabindex="-1"
                        aria-hidden="true"
                        @mousedown.prevent
                        @click.stop="emit('pick', foe.key)"
                        @pointerenter="emit('point', foe.key)"
                        @pointerleave="emit('point', null)"
                    />
                </CharacterLayers>
            </div>
        </div>
    </TransitionGroup>
</template>

<style scoped>
/* In front of the characters, as the cards they stand for are in front of the view. */
.foe-sprites {
  position: absolute;
  inset: 0;
  isolation: isolate;
  pointer-events: none;
}

/*
 * `left` is the sprite's middle; its feet stand on the view's floor, the stage's bottom edge. A large foe, `drawn twice
 * as large`, grows from its feet, the highlight and the overlay with it; the shakes and flashes aimed at it move its
 * picture inside.
 */
.foe-sprite {
  position: absolute;
  bottom: 0;
  translate: -50% 0;
  scale: var(--foe-size, 1);
  transform-origin: 50% 100%;
  transition: left 0.5s ease-in-out;
}

/* Fitted to its box, which shrinks as more foes share the view, before its size grows it. */
.sprite {
  display: block;
  max-width: var(--foe-width);
  max-height: var(--foe-height);
}

/* The foe a choice on cards highlights: a red rectangle around its drawing. */
.target-mark {
  position: absolute;
  box-sizing: border-box;
  border: 6px solid #ff3b3b;
  border-radius: 6px;
}

/* The click on a sprite offered, over its drawing: the screen readers and the keyboard pick on the cards. */
.target {
  position: absolute;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  pointer-events: auto;
}

/* A plain picture standing in for a sprite without a file, its label at the top. */
.silhouette {
  position: relative;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: min(300px, var(--foe-width));
  height: min(520px, var(--foe-height));
  border-radius: 150px 150px 24px 24px;
  background: rgb(255 255 255 / 0.14);
  border: 2px solid rgb(255 255 255 / 0.3);
  font: 600 140px/1 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.5);
}

.label {
  position: absolute;
  top: 28px;
  right: 12px;
  left: 12px;
  text-align: center;
  font: 28px/1.2 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.55);
}

.foe-sprite-enter-active,
.foe-sprite-leave-active {
  transition: opacity 0.5s ease, left 0.5s ease-in-out;
}

.foe-sprite-enter-from,
.foe-sprite-leave-to {
  opacity: 0;
}

.less-motion .foe-sprite,
.less-motion .foe-sprite-enter-active,
.less-motion .foe-sprite-leave-active {
  transition: none;
}
</style>
