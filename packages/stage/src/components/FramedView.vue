<script setup lang="ts" generic="Scene extends { key: string }">
import type { WalkCommand } from '@cyberdeck/core'
import { computed, useTemplateRef } from 'vue'
import { MOTION_MILLISECONDS, type PadButton, type SceneMotion, type ShownScene } from '../player/useSceneMotion'
import { boxStyle as boxStyleOf } from '../player/textBoxStyles'
import StageKey from './StageKey.vue'

/**
 * A view framed like a window above a message box, as a walk through a dungeon or along a street shows it, with the
 * movement buttons beside it as a cross. The buttons stay on screen from move to move and take no press while a
 * move's slide, turn or shake plays, or while the view is held. Each scene is drawn by the `scene` slot; the `beside`
 * slot holds what else the view shows around the frame, such as a dungeon's corner map; the `place` slot heads the
 * message box, as a dungeon's place name and compass. The window stands where the layout puts it (`--view-left`,
 * `--view-top`, `--view-width`, `--view-height`), under the stage's characters, which are drawn inside it. While a
 * scene the walk plays goes on (`isStill`), the view stays, without its buttons or its message box: the text box and
 * the choices take the message box's place. The message box looks like the game's text box, where it stands, so that
 * neither changes as a scene takes over from the walk; the movement buttons are `--pad-button` across. Each slide,
 * turn or shake ending says so (`settled`, with the class that played it), so that the move ends with its last frame.
 */
const props = defineProps<{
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
    /** The Menu button's tooltip, naming its key. */
    menuTitle?: string
    /** The key the Menu button shows under its words, when the player asks for keys: empty for none. */
    menuKey?: string
    /** The player asks for keys on the buttons: each movement button shows its key under its glyph. */
    showsKeys?: boolean
    /** The game's looks for its text box: classes of its styles and CSS, a picture frame. */
    boxClasses?: readonly string[]
    boxFrame?: string | null
    /** A scene the walk plays goes on: the view stays, without buttons or message box. */
    isStill?: boolean
}>()
const emit = defineEmits<{ press: [command: WalkCommand]; menu: []; settled: [motionClass: string | null] }>()

defineSlots<{ scene: (props: { scene: Scene }) => unknown; beside?: () => unknown; place?: () => unknown }>()

const boxStyle = computed(() => boxStyleOf(props.boxFrame))
const messageBox = useTemplateRef<HTMLElement>('messageBox')

defineExpose({
    /** The message box, which the layout measures: undefined while the view is still. */
    messageBox: () => messageBox.value ?? undefined,
})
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
            @animationend.self="emit('settled', 'bump')"
        >
            <div
                v-for="shown in scenes"
                :key="shown.scene.key"
                class="walk-scene"
                :class="shown.motionClass"
                @animationend.self="emit('settled', shown.motionClass)"
            >
                <slot
                    name="scene"
                    :scene="shown.scene"
                />
            </div>
        </div>
        <div
            v-if="!isStill"
            ref="messageBox"
            class="walk-message"
            :class="boxClasses"
            :style="boxStyle"
            aria-hidden="true"
        >
            <slot name="place" />
            <p class="walk-caption">{{ caption }}</p>
        </div>
        <div
            v-if="!isStill"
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
                :title="button.title"
                :aria-disabled="isHeld ? 'true' : undefined"
                @click.stop="emit('press', button.command)"
            >{{ button.glyph }}<StageKey
                v-if="showsKeys && button.key !== ''"
                :name="button.key"
            /></button>
            <button
                v-if="menuLabel != null"
                class="walk-button menu stage-button"
                :class="{ held: isHeld }"
                :title="menuTitle"
                :aria-disabled="isHeld ? 'true' : undefined"
                @click.stop="emit('menu')"
            >{{ menuLabel }}<StageKey
                v-if="menuKey"
                :name="menuKey"
            /></button>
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
 * The view, framed like a window, its picture or the engine's drawing filling it, where the layout puts its window:
 * the border around it. Under the stage's own layer, whose characters stand in the window over the view.
 */
.walk-frame {
  position: absolute;
  z-index: -1;
  top: calc(var(--view-top) - var(--view-border));
  left: calc(var(--view-left) - var(--view-border));
  width: calc(var(--view-width) + 2 * var(--view-border));
  height: calc(var(--view-height) + 2 * var(--view-border));
  overflow: hidden;
  box-sizing: border-box;
  border: var(--view-border) solid #2a1f16;
  border-radius: 6px;
  outline: 3px solid rgb(214 170 110 / 0.55);
  outline-offset: -16px;
  box-shadow: 0 0 0 4px #0a0d14, 0 18px 40px rgb(0 0 0 / 0.6);
  background: #050302;
}

/*
 * Each view on a layer of its own from the start, drawn apart from the rest of the page: a move only slides, scales
 * or fades the layers already drawn, the view coming in drawn once as it appears.
 */
.walk-scene {
  position: absolute;
  inset: 0;
  contain: strict;
  will-change: transform, opacity;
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
  25% { transform: translateX(-10px); }
  75% { transform: translateX(10px); }
}

/*
 * Under the view and the menu buttons, where the text box stands, the message box, headed by the place when there is
 * one: from the text box's left edge to the movement buttons' room, its words as large. It reaches up to the menu's
 * lowest place, and grows upwards, the menu and the view making room, for words that need more.
 */
.walk-message {
  position: absolute;
  bottom: 48px;
  left: calc((100% - var(--box-width)) / 2);
  right: max(var(--pad-room), (100% - var(--box-width)) / 2);
  min-height: var(--message-height, 236px);
  box-sizing: border-box;
  padding: 24px 72px 36px;
  font: calc(44px * var(--text-scale, 1))/1.5 Gelasio, Georgia, serif;
}

/* How the box looks, the text box's own look, below anything a game's CSS says of its text box. */
:where(.walk-message) {
  border-radius: 20px;
  background: rgb(8 10 16 / 0.82);
  border: 2px solid rgb(120 220 255 / 0.35);
  box-shadow: 0 0 40px rgb(0 200 255 / 0.12);
  color: #f2f4f8;
}

/* A line is kept while there is nothing to say, so that the box and the view keep their size as a move says a line. */
.walk-caption {
  min-height: 1.5em;
  margin: 0;
}

/*
 * The movement buttons, as a cross in the lower right corner beside the message box and the menu's row, which leave
 * it its room (`padRoom`): forward above, back below, the turns at the sides.
 */
.walk-pad {
  position: absolute;
  right: 24px;
  bottom: 48px;
  display: grid;
  grid-template: repeat(3, var(--pad-button, 72px)) / repeat(3, var(--pad-button, 72px));
  gap: 8px;
  pointer-events: auto;
}

.walk-button {
  font-size: calc(var(--pad-button, 72px) * 0.47);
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
  padding: 0;
  font-size: calc(var(--pad-button, 72px) * 0.3);
}

/* A button's key, when shown, under its glyph or words: the square button has no room beside them. */
.walk-button .stage-key {
  display: block;
  width: fit-content;
  margin: 2px auto 0;
  font-size: calc(var(--pad-button, 72px) * 0.22);
  line-height: 1.2;
}

/* Held while a move plays: dimmed, the focus kept, as a choice's buttons that stay. */
.walk-button.held {
  opacity: 0.5;
  cursor: default;
}
</style>
