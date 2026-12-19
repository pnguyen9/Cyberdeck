<script setup lang="ts" generic="Scene extends { key: string }">
import type { WalkCommand } from '@cyberdeck/core'
import { MOTION_MILLISECONDS, type PadButton, type SceneMotion, type ShownScene } from '../player/useSceneMotion'

/**
 * A view framed like a window above a message box, as a walk through a dungeon or along a street shows it, with the
 * movement buttons beside it as a cross. The buttons stay on screen from move to move and take no press while a
 * move's slide, turn or shake plays, or while the view is held. Each scene is drawn by the `scene` slot; the `beside`
 * slot holds what else the view shows around the frame, such as a dungeon's corner map; the `place` slot heads the
 * message box, as a dungeon's place name and compass.
 */
defineProps<{
    /** The view shown, and while a move plays, the one it left. */
    scenes: readonly ShownScene<Scene>[]
    motion: SceneMotion | null
    /** The buttons take no press: a move plays, or the view is held. */
    isHeld: boolean
    /** The words in the message box under the view. */
    caption: string
    buttons: readonly PadButton[]
    /** The name of the group of buttons, for screen readers. */
    padLabel: string
    /** The words of the Menu button in the pad's corner, for a walk with a menu (`, menu Camp`): none without. */
    menuLabel?: string | null
}>()
const emit = defineEmits<{ press: [command: WalkCommand]; menu: [] }>()

defineSlots<{ scene: (props: { scene: Scene }) => unknown; beside?: () => unknown; place?: () => unknown }>()
</script>

<template>
    <div
        class="framed-view"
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
                <slot
                    name="scene"
                    :scene="shown.scene"
                />
            </div>
        </div>
        <div
            class="walk-message"
            aria-hidden="true"
        >
            <slot name="place" />
            <p class="walk-caption">{{ caption }}</p>
        </div>
        <div
            class="walk-pad"
            role="group"
            :aria-label="padLabel"
        >
            <button
                v-for="button in buttons"
                :key="button.command"
                class="walk-button stage-button"
                :class="[button.command, { held: isHeld }]"
                :aria-label="button.label"
                :aria-disabled="isHeld ? 'true' : undefined"
                @click.stop="emit('press', button.command)"
            >{{ button.glyph }}</button>
            <button
                v-if="menuLabel != null"
                class="walk-button menu stage-button"
                :class="{ held: isHeld }"
                :aria-disabled="isHeld ? 'true' : undefined"
                @click.stop="emit('menu')"
            >{{ menuLabel }}</button>
        </div>
        <slot name="beside" />
    </div>
</template>

<style scoped>
.framed-view {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/*
 * The view, framed like a window, its picture or the engine's drawing filling it: from the top of the stage down to
 * the party's row, or to the row of menu buttons without a party, as wide as its height gives at 16:9.
 */
.walk-frame {
  position: absolute;
  top: 32px;
  bottom: calc(var(--quick-menu-top, 357px) + 16px + var(--party-under-view, 0px));
  left: 50%;
  aspect-ratio: 16 / 9;
  transform: translateX(-50%);
  overflow: hidden;
  box-sizing: border-box;
  border: 10px solid #2a1f16;
  border-radius: 6px;
  outline: 3px solid rgb(214 170 110 / 0.55);
  outline-offset: -16px;
  box-shadow: 0 0 0 4px #0a0d14, 0 18px 40px rgb(0 0 0 / 0.6);
  background: #050302;
}

.walk-scene {
  position: absolute;
  inset: 0;
}

/* A step slides the view towards the viewer or away, a turn swings it a quarter round; the view left goes as the new one comes. */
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

/* Under the view and the menu buttons, where the text box stands, the message box, headed by the place when there is one. */
.walk-message {
  position: absolute;
  bottom: 48px;
  left: 50%;
  width: var(--box-width);
  height: calc(var(--quick-menu-bottom, 310px) - 80px);
  transform: translateX(-50%);
  box-sizing: border-box;
  padding: 18px 32px;
  border: 3px solid rgb(214 170 110 / 0.55);
  border-radius: 10px;
  background: rgb(8 10 16 / 0.9);
  font: calc(34px * var(--text-scale, 1))/1.3 Gelasio, Georgia, serif;
  color: #f2f4f8;
}

.walk-caption {
  margin: 0;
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

/* The Menu button, in the pad's lower right corner, beside the step back. */
.walk-button.menu {
  grid-area: 3 / 3;
  font-size: 24px;
}

/* Held while a move plays: dimmed, the focus kept, as a choice's buttons that stay. */
.walk-button.held {
  opacity: 0.5;
  cursor: default;
}
</style>
