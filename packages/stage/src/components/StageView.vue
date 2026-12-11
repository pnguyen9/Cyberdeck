<script setup lang="ts">
import type { ResolvedAnimation, StageCatalog, StageState } from '@cyberdeck/core'
import type { Scheduler } from '../playback/timers'
import StagePicture from './StagePicture.vue'
import { usePictureSurroundings } from '../player/pictureSurroundings'
import { useStageView } from '../player/useStageView'

const props = defineProps<{ stage: StageState; catalog: StageCatalog; scheduler: Scheduler }>()
const { feet } = usePictureSurroundings()
const { background, characters, transition, illustration, silentMusicName } = useStageView({
    stage: () => props.stage,
    catalog: () => props.catalog,
    scheduler: props.scheduler,
    feet,
})

/** Far enough for a character to start or end outside the stage, wherever it stands. */
const SLIDE_DISTANCE = '1920px'

const AT_PLACE = 'translateX(-50%)'
const FROM_LEFT = `translateX(calc(-50% - ${SLIDE_DISTANCE}))`
const FROM_RIGHT = `translateX(calc(-50% + ${SLIDE_DISTANCE}))`

/** Keyframes of an animation as it plays on entrance. Exits play them backwards. */
function keyframesOf(animation: ResolvedAnimation): Keyframe[] | null {
    switch (animation.kind) {
        case 'instant':
            return null
        case 'fade':
            return [{ opacity: 0 }, { opacity: 1 }]
        case 'slide-from-left':
        case 'slide-to-left':
            return [{ transform: FROM_LEFT }, { transform: AT_PLACE }]
        case 'slide-from-right':
        case 'slide-to-right':
            return [{ transform: FROM_RIGHT }, { transform: AT_PLACE }]
    }
}

function play(element: Element, animation: ResolvedAnimation | undefined, direction: 'normal' | 'reverse', done: () => void) {
    const keyframes = animation === undefined ? null : keyframesOf(animation)

    if (animation === undefined || keyframes === null || animation.durationMs === 0) {
        done()
        return
    }
    const running = element.animate(keyframes, {
        duration: animation.durationMs,
        easing: direction === 'normal' ? 'ease-out' : 'ease-in',
        direction,
    })

    running.onfinish = done
    running.oncancel = done
}

/** Characters enter and leave as the text says. The stage state keeps how. */
function onEnter(element: Element, done: () => void) {
    const characterId = (element as HTMLElement).dataset.characterId

    play(element, props.stage.characters.find(onStage => onStage.characterId === characterId)?.entrance, 'normal', done)
}

function onLeave(element: Element, done: () => void) {
    const characterId = (element as HTMLElement).dataset.characterId ?? ''

    play(element, props.stage.departures[characterId], 'reverse', done)
}
</script>

<template>
    <div
        class="stage"
        :class="stage.tint === null ? null : `tint-${stage.tint}`"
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
                :style="background.style"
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
                    class="turn"
                    :class="character.turnClass"
                    :style="character.turnStyle"
                >
                    <StagePicture
                        v-if="character.imageUrl !== null"
                        class="sprite"
                        :class="{ mirrored: character.isMirrored }"
                        :url="character.imageUrl"
                        :alt="character.pictureName"
                    />
                    <template v-else>
                        <div class="silhouette">
                            <span class="placeholder-label character-label">{{ character.name }} · {{ character.expression }}</span>
                            {{ character.name.charAt(0).toUpperCase() }}<span class="facing">{{ character.facingArrow }}</span>
                        </div>
                    </template>
                </div>
            </div>
        </TransitionGroup>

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

/* `left` is the character's centre. Moves glide over the duration the stage state gives. */
.character {
  position: absolute;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  transform: translateX(-50%);
  transform-origin: 50% 100%;
  transition-property: left, scale, filter;
  transition-timing-function: ease-in-out;
}

/* Sprites stand on the bottom edge, behind the textbox, as in most visual novels. */
.sprite {
  display: block;
  max-height: 960px;
  max-width: 800px;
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
:global(.less-motion) .turning-out,
:global(.less-motion) .turning-in {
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

/* Tints colour everything on stage, backgrounds and characters, until changed. Before the transitions
   below, which take over while a background changes. */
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

.tint-sepia .background,
.tint-sepia .characters {
  filter: sepia(0.85) contrast(1.05) brightness(0.95);
}

.tint-night .background,
.tint-night .characters {
  filter: brightness(0.5) saturate(0.6) sepia(0.3) hue-rotate(180deg);
}

.tint-grey .background,
.tint-grey .characters {
  filter: grayscale(1);
}
</style>
