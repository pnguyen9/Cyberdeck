<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { cardKey, type CardRef, type StageCatalog, type StageState } from '@cyberdeck/core'
import type { Scheduler } from '../ports/timers'
import StagePicture from './StagePicture.vue'
import CharacterLayers from './CharacterLayers.vue'
import FoeSprites from './FoeSprites.vue'
import { usePictureSurroundings } from '../player/pictureSurroundings'
import { usePlayerSurroundings } from '../player/playerSurroundings'
import type { StageAnimation } from '../player/stageEffects'
import type { PictureTargets } from '../player/useCardTargets'
import { SPRITE_MAXIMUM } from '../player/stageDrawing'
import { useStageView } from '../player/useStageView'

const props = defineProps<{
    stage: StageState
    catalog: StageCatalog
    scheduler: Scheduler
    /**
     * The foes a choice on cards offers, whose pictures on the stage and sprites standing in the view take a click, and
     * those a red rectangle surrounds.
     */
    pictureTargets: PictureTargets
    /** Whether a walk's or a street's framed view shows: the foes' cards stand in it as sprites. */
    foesInView?: boolean
}>()
/** `pick`: a foe's picture offered was clicked, by its card's key; `point`: the pointer came over one, or left it (null). */
const emit = defineEmits<{ pick: [key: string]; point: [key: string | null] }>()
const { feet } = usePictureSurroundings()
const { elements } = usePlayerSurroundings()
const { background, characters, foes, transition, illustration, tintStyle, tintClass, silentMusicName, entranceOf, exitOf } = useStageView({
    stage: () => props.stage,
    catalog: () => props.catalog,
    scheduler: props.scheduler,
    feet,
    foesInView: () => props.foesInView,
})
const foeSprites = useTemplateRef<InstanceType<typeof FoeSprites>>('foeSprites')

function play(element: Element, animation: StageAnimation | null, done: () => void) {
    if (animation === null) {
        done()
    } else {
        void elements.animate(element, animation).then(done)
    }
}

/** Characters enter and leave as the text says. Each element carries the character it draws. */
function onEnter(element: Element, done: () => void) {
    play(element, entranceOf((element as HTMLElement).dataset.characterId ?? ''), done)
}

function onLeave(element: Element, done: () => void) {
    play(element, exitOf((element as HTMLElement).dataset.characterId ?? ''), done)
}

/** Each character's picture, by character, for the shakes and flashes aimed at it. */
const characterElements = new Map<string, Element>()

function keepCharacter(characterId: string, element: unknown) {
    if (element instanceof Element) {
        characterElements.set(characterId, element)
    } else {
        characterElements.delete(characterId)
    }
}

defineExpose({
    /**
     * Plays a shake or a flash aimed at a card on its character's picture, when it stands on the stage, and on the
     * card's sprite, when it stands in a walk's or a street's view.
     */
    animateCard(card: CardRef, animation: StageAnimation) {
        const element = characterElements.get(card.characterId)

        if (element !== undefined) {
            void elements.animate(element, animation)
        }
        foeSprites.value?.animate(cardKey(card), animation)
    },
})

const spriteMaximumWidth = `${String(SPRITE_MAXIMUM.width)}px`
const spriteMaximumHeight = `${String(SPRITE_MAXIMUM.height)}px`
</script>

<template>
    <div
        class="stage"
        :class="tintClass"
        :style="transition.style"
    >
        <!-- A cut leaves at once: left to CSS, it would wait out the tint's transition with the old background still drawn. -->
        <Transition
            :name="transition.name"
            :mode="transition.mode"
            :css="transition.name !== 'cut'"
        >
            <div
                :key="background.key"
                class="background"
                :style="[background.style, tintStyle]"
            >
                <StagePicture
                    v-if="background.url !== null"
                    class="fill"
                    :url="background.url"
                    alt=""
                />
            </div>
        </Transition>

        <TransitionGroup
            tag="div"
            class="characters"
            :style="tintStyle"
            :css="false"
            @enter="onEnter"
            @leave="onLeave"
        >
            <div
                v-for="character in characters"
                :key="character.characterId"
                class="character"
                :class="{ 'upper-body': character.isUpperBody }"
                :data-character-id="character.characterId"
                :style="character.style"
            >
                <div
                    :ref="element => keepCharacter(character.characterId, element)"
                    class="turn"
                    :class="character.turnClass"
                    :style="character.turnStyle"
                >
                    <CharacterLayers :layers="character.layers">
                        <StagePicture
                            v-if="character.imageUrl !== null"
                            class="sprite"
                            :class="{ mirrored: character.isMirrored }"
                            :style="character.pictureStyle"
                            :url="character.imageUrl"
                            :alt="character.pictureName"
                        />
                        <template v-else>
                            <div class="silhouette">
                                <span class="placeholder-label character-label">{{ character.placeholderLabel }}</span>
                                {{ character.initial }}<span class="facing">{{ character.facingArrow }}</span>
                            </div>
                        </template>
                        <div
                            v-if="pictureTargets.markedCharacterIds.includes(character.characterId)"
                            class="target-mark"
                            :style="character.targetStyle"
                        />
                        <button
                            v-if="character.characterId in pictureTargets.characterKeys"
                            class="target"
                            :style="character.targetStyle"
                            tabindex="-1"
                            aria-hidden="true"
                            @mousedown.prevent
                            @click.stop="emit('pick', pictureTargets.characterKeys[character.characterId] ?? '')"
                            @pointerenter="emit('point', pictureTargets.characterKeys[character.characterId] ?? null)"
                            @pointerleave="emit('point', null)"
                        />
                    </CharacterLayers>
                </div>
            </div>
        </TransitionGroup>

        <FoeSprites
            ref="foeSprites"
            :foes="foes"
            :targets="pictureTargets"
            :style="tintStyle"
            @pick="emit('pick', $event)"
            @point="emit('point', $event)"
        />

        <Transition name="illustration">
            <div
                v-if="illustration !== null"
                :key="illustration.key"
                class="illustration"
                :style="illustration.style"
            >
                <StagePicture
                    v-if="illustration.url !== null"
                    class="fill"
                    :url="illustration.url"
                    alt=""
                />
                <span
                    v-if="illustration.placeholderName !== null"
                    class="placeholder-label illustration-label"
                >{{ illustration.placeholderName }}</span>
            </div>
        </Transition>
        <div class="placeholder-label stage-labels">
            <span v-if="background.placeholderName !== null">{{ background.placeholderName }}</span>
            <span v-if="silentMusicName !== null">♪ {{ silentMusicName }}</span>
        </div>
    </div>
</template>

<style scoped>
.stage,
.background {
  position: absolute;
  inset: 0;
}

.background {
  background-size: cover;
  background-position: center;
}

/* A background or an illustration covers the stage, its middle kept, as `background-size: cover` would. */
.fill {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.placeholder-label {
  font: 28px/1.2 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.55);
}

.stage-labels {
  position: absolute;
  top: 32px;
  right: 40px;
  display: flex;
  gap: 32px;
}

/* A layer of their own: depths order the characters among themselves, and an illustration still covers them all. */
.characters {
  position: absolute;
  inset: 0;
  isolation: isolate;
}

/* `left` is the character's centre at every depth: `translate` centres the box before `scale` grows it around
   its middle, and the slides move `transform` alone. Moves glide over the duration the stage state gives. */
.character {
  position: absolute;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  translate: -50% 0;
  transform-origin: 50% 100%;
  transition-property: left, scale, filter;
  transition-timing-function: ease-in-out;
}

/* Sprites stand on the bottom edge, behind the textbox, as in most visual novels. */
.sprite {
  display: block;
  box-sizing: border-box;
  max-height: v-bind(spriteMaximumHeight);
  max-width: v-bind(spriteMaximumWidth);
}

.mirrored {
  transform: scaleX(-1);
}

/* An upper-body picture: at its set height whatever its file's size, taller than the stage. */
.upper-body .sprite {
  height: var(--upper-body-height);
  width: auto;
  max-width: none;
  max-height: none;
}

/* The foe a choice on cards highlights: a red rectangle around its drawing and its frame, inside its picture's box. */
.target-mark {
  position: absolute;
  box-sizing: border-box;
  border: 6px solid #ff3b3b;
  border-radius: 6px;
  pointer-events: none;
}

/* The click on a foe's picture offered, over its drawing: the screen readers and the keyboard pick on the cards. */
.target {
  position: absolute;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  pointer-events: auto;
}

/* A picture turning over: narrowing to its edge, then widening as the new one. */
.turning-out {
  animation: turn-out var(--turn-ms) ease-in forwards;
}

.turning-in {
  animation: turn-in var(--turn-ms) ease-out;
}

@keyframes turn-out {
  to { transform: scaleX(0); }
}

@keyframes turn-in {
  from { transform: scaleX(0); }
}

/* Less motion, the player's choice or the system's: a picture changes without turning. */
.less-motion .turning-out,
.less-motion .turning-in {
  animation: none;
}

.silhouette {
  position: relative;
  display: grid;
  place-items: center;
  width: 300px;
  height: 520px;
  border-radius: 150px 150px 24px 24px;
  background: rgb(255 255 255 / 0.14);
  border: 2px solid rgb(255 255 255 / 0.3);
  font: 600 140px/1 system-ui, sans-serif;
  color: rgb(255 255 255 / 0.5);
}

.facing {
  font-size: 64px;
}

/* Placeholders stand above the textbox, their labels at the top where neither the box nor the menu covers them. */
.silhouette {
  margin-bottom: 300px;
}

.character-label {
  position: absolute;
  top: 28px;
  right: 12px;
  left: 12px;
  text-align: center;
}

/* A pixel past each edge: on a stage scaled to a fraction, the background never shows at the border. */
.illustration {
  position: absolute;
  inset: -1px;
  background-size: cover;
  background-position: center;
}

/* At the top middle: the leave button and the stage's labels hold the corners. */
.illustration-label {
  position: absolute;
  top: 48px;
  left: 50%;
  transform: translateX(-50%);
}

/* Tints colour everything on stage, backgrounds and characters, until changed (`tintStyle`). Before the
   transitions below, which take over while a background changes. */
.background,
.characters {
  transition: filter 0.8s ease;
}

.illustration-enter-active,
.illustration-leave-active {
  transition: opacity 0.6s ease;
}

.illustration-enter-from,
.illustration-leave-to {
  opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--transition-ms) ease;
}

/* Through a colour: out then in, each in half the time. */
.black-enter-active,
.black-leave-active,
.white-enter-active,
.white-leave-active {
  transition: opacity calc(var(--transition-ms) / 2) ease;
}

.fade-enter-from,
.fade-leave-to,
.black-enter-from,
.black-leave-to,
.white-enter-from,
.white-leave-to {
  opacity: 0;
}
</style>
