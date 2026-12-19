<script setup lang="ts">
import type { WalkCommand } from '@cyberdeck/core'
import { useStageMessages } from '../i18n/messages'
import { MOTION_MILLISECONDS, type ShownScene, type WalkMotion } from '../player/useWalk'
import { SKETCH_HEIGHT, SKETCH_WIDTH } from '../player/walkSight'

/**
 * A walk through a dungeon: the framed view ahead above a message box, and the four movement buttons, which stay on
 * screen from step to step and take no press while a move's slide, turn or shake plays.
 */
defineProps<{
    /** The view from where the party stands, and while a move plays, the one it left. */
    scenes: readonly ShownScene[]
    motion: WalkMotion | null
    isMoving: boolean
    /** What the last move did. */
    caption: string
}>()
const emit = defineEmits<{ press: [command: WalkCommand] }>()
const messages = useStageMessages()

/** The pad's buttons, each at its place: forward above, turns at the sides, back below. */
const BUTTONS: readonly { command: WalkCommand; glyph: string }[] = [
    { command: 'forward', glyph: '▲' },
    { command: 'turnLeft', glyph: '↶' },
    { command: 'turnRight', glyph: '↷' },
    { command: 'back', glyph: '▼' },
]
</script>

<template>
    <div
        class="walk"
        :style="{ '--motion-ms': `${MOTION_MILLISECONDS}ms` }"
    >
        <div
            class="walk-frame"
            :class="{ bump: motion === 'bump' }"
            aria-hidden="true"
        >
            <div
                v-for="shown in scenes"
                :key="shown.scene.key"
                class="walk-scene"
                :class="shown.motionClass"
            >
                <img
                    v-if="shown.scene.pictureUrl !== null"
                    class="walk-picture"
                    :src="shown.scene.pictureUrl"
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
                        v-for="shape in shown.scene.shapes"
                        :key="shape.id"
                        :class="[shape.kind, { door: shape.isDoor }]"
                        :points="shape.points"
                    />
                </svg>
            </div>
        </div>
        <p
            class="walk-message"
            aria-hidden="true"
        >{{ caption }}</p>
        <div
            class="walk-pad"
            role="group"
            :aria-label="messages.player.walkButtons"
        >
            <button
                v-for="button in BUTTONS"
                :key="button.command"
                class="walk-button stage-button"
                :class="[button.command, { held: isMoving }]"
                :aria-label="messages.player.walkCommands[button.command]"
                :aria-disabled="isMoving ? 'true' : undefined"
                @click.stop="emit('press', button.command)"
            >{{ button.glyph }}</button>
        </div>
    </div>
</template>

<style scoped>
.walk {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/*
 * The view ahead, framed like a window onto the dungeon, its picture or the engine's sketch filling it: from the top
 * of the stage down to the row of menu buttons, as wide as its height gives at 16:9.
 */
.walk-frame {
  position: absolute;
  top: 32px;
  bottom: calc(var(--quick-menu-top, 357px) + 16px);
  left: 50%;
  aspect-ratio: 16 / 9;
  transform: translateX(-50%);
  overflow: hidden;
  box-sizing: border-box;
  border: 10px solid #1b2233;
  border-radius: 6px;
  outline: 3px solid rgb(158 234 255 / 0.55);
  outline-offset: -16px;
  box-shadow: 0 0 0 4px #0a0d14, 0 18px 40px rgb(0 0 0 / 0.6);
  background: #05070b;
}

.walk-scene {
  position: absolute;
  inset: 0;
}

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

/* A step slides the view towards the party or away, a turn swings it a quarter round; the view left goes as the new one comes. */
.into-forward {
  animation: grow-in var(--motion-ms) ease-out;
}

.out-forward {
  animation: grow-out var(--motion-ms) ease-in forwards;
}

.into-back {
  animation: shrink-in var(--motion-ms) ease-out;
}

.out-back {
  animation: shrink-out var(--motion-ms) ease-in forwards;
}

.into-turnRight {
  animation: from-right var(--motion-ms) ease-in-out;
}

.out-turnRight {
  animation: to-left var(--motion-ms) ease-in-out forwards;
}

.into-turnLeft {
  animation: from-left var(--motion-ms) ease-in-out;
}

.out-turnLeft {
  animation: to-right var(--motion-ms) ease-in-out forwards;
}

.bump {
  animation: bump var(--motion-ms) linear;
}

@keyframes grow-in {
  from { transform: scale(0.85); }
}

@keyframes grow-out {
  to { transform: scale(1.4); opacity: 0; }
}

@keyframes shrink-in {
  from { transform: scale(1.25); }
}

@keyframes shrink-out {
  to { transform: scale(0.7); opacity: 0; }
}

@keyframes from-right {
  from { transform: translateX(100%); }
}

@keyframes to-left {
  to { transform: translateX(-100%); }
}

@keyframes from-left {
  from { transform: translateX(-100%); }
}

@keyframes to-right {
  to { transform: translateX(100%); }
}

@keyframes bump {
  25% { transform: translateX(calc(-50% - 10px)); }
  75% { transform: translateX(calc(-50% + 10px)); }
}

/* Under the view and the menu buttons, where the text box stands, the message box says what the last move did. */
.walk-message {
  position: absolute;
  bottom: 48px;
  left: 50%;
  width: var(--box-width);
  height: calc(var(--quick-menu-bottom, 310px) - 80px);
  margin: 0;
  transform: translateX(-50%);
  box-sizing: border-box;
  padding: 18px 32px;
  border: 3px solid rgb(158 234 255 / 0.55);
  border-radius: 10px;
  background: rgb(8 10 16 / 0.9);
  font: calc(34px * var(--text-scale, 1))/1.3 Gelasio, Georgia, serif;
  color: #f2f4f8;
}

/* The movement buttons, as a cross beside the view: forward above, back below, the turns at the sides. */
.walk-pad {
  position: absolute;
  right: 3%;
  bottom: calc(var(--quick-menu-top, 357px) + 40px);
  display: grid;
  grid-template: repeat(3, 96px) / repeat(3, 96px);
  gap: 8px;
  pointer-events: auto;
}

.walk-button {
  font-size: 44px;
  border-radius: 14px;
}

.walk-button.forward {
  grid-area: 1 / 2;
}

.walk-button.turnLeft {
  grid-area: 2 / 1;
}

.walk-button.turnRight {
  grid-area: 2 / 3;
}

.walk-button.back {
  grid-area: 3 / 2;
}

/* Held while a move plays: dimmed, the focus kept, as a choice's buttons that stay. */
.walk-button.held {
  opacity: 0.5;
  cursor: default;
}
</style>
