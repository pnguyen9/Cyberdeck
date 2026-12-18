<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useAboutApp } from '../app/aboutApp'
import { useModalDialog } from '../app/modalDialog'
import { useLocale } from '../i18n/locale'
import { BORDER_KINDS, FONT_CHOICES, FONT_STACKS, LOOK_PRESETS, type AppLook } from '../look/appLook'
import { useAppLook } from '../look/appLookState'
import { useLookSetting } from '../look/useLookSetting'
import ColourField from './ColourField.vue'
import { useStageMessages } from '../i18n/messages'

defineOptions({ inheritAttrs: false })
/** The button opening the setting of the application's own look, and the setting, over the screen. */
const appLook = useAppLook()
const { look, custom, preset, change, changeCorner, pickPreset, refreshContrasts } = appLook
const appName = useAboutApp()?.name ?? ''
const locale = useLocale()
const messages = useStageMessages()
const { presetSwatches, customSwatch, presetLabel, isDefaultPreset, resetToDefault, contrastLines } = useLookSetting({
    look: appLook,
    messages: () => messages.value.look,
    locale: () => locale.value,
})
/** Each corner's name, in the order of the look's corners. */
const cornerLabels = computed<readonly string[]>(() => Object.values(messages.value.look.corners))
const { isOpen, backdrop, open, close, onClose } = useModalDialog(useTemplateRef<HTMLDialogElement>('dialog'), { beforeOpen: refreshContrasts })

function onDialogClick(event: MouseEvent) {
    backdrop.onClick(event)
    refreshContrasts()
}
</script>

<template>
    <button
        type="button"
        v-bind="$attrs"
        aria-haspopup="dialog"
        @click="open"
    >{{ messages.look.look }}</button>
    <dialog
        v-if="isOpen"
        ref="dialog"
        class="app-look"
        aria-labelledby="app-look-title"
        @close="onClose"
        @pointerdown="backdrop.onPointerDown"
        @click="onDialogClick"
        @change="refreshContrasts"
        @keydown.stop
    >
        <header class="look-header">
            <h2 id="app-look-title">{{ messages.look.lookOfApp({ app: appName }) }}</h2>
            <button
                type="button"
                class="button"
                @click="close"
            >{{ messages.look.close }}</button>
        </header>
        <p class="look-muted">{{ messages.look.onlyApp({ app: appName }) }}</p>

        <h3 id="app-look-presets">{{ messages.look.presets }}</h3>
        <div
            class="presets"
            role="group"
            aria-labelledby="app-look-presets"
        >
            <button
                v-for="name in LOOK_PRESETS"
                :key="name"
                type="button"
                class="preset"
                :aria-pressed="preset === name"
                :data-preset="name"
                @click="pickPreset(name)"
            >
                <span
                    class="swatch look-swatch"
                    :style="presetSwatches[name]"
                    aria-hidden="true"
                ><span>Aa</span></span>
                <span>{{ presetLabel(name) }}</span>
            </button>
            <button
                v-if="custom !== null && customSwatch !== null"
                type="button"
                class="preset"
                :aria-pressed="preset === null"
                data-preset="custom"
                @click="pickPreset('custom')"
            >
                <span
                    class="swatch look-swatch"
                    :style="customSwatch"
                    aria-hidden="true"
                ><span>Aa</span></span>
                <span>{{ messages.look.custom }}</span>
            </button>
        </div>

        <h3>{{ messages.look.inDepth }}</h3>
        <fieldset>
            <legend>{{ messages.look.background }}</legend>
            <div class="choices">
                <label><input
                    type="radio"
                    name="background-kind"
                    :checked="look.backgroundKind === 'colour'"
                    @change="change({ backgroundKind: 'colour' })"
                > {{ messages.look.oneColour }}</label>
                <label><input
                    type="radio"
                    name="background-kind"
                    :checked="look.backgroundKind === 'gradient'"
                    @change="change({ backgroundKind: 'gradient' })"
                > {{ messages.look.gradient }}</label>
            </div>
            <ColourField
                v-if="look.backgroundKind === 'colour'"
                :model-value="look.backgroundColour"
                :label="messages.look.colour"
                @update:model-value="colour => change({ backgroundColour: colour })"
            />
            <div
                v-else
                class="corners"
            >
                <ColourField
                    v-for="(corner, index) in look.corners"
                    :key="index"
                    :model-value="corner"
                    :label="cornerLabels[index]!"
                    @update:model-value="colour => changeCorner(index, colour)"
                />
            </div>
            <label class="check">
                <input
                    type="checkbox"
                    :checked="look.readableBox"
                    aria-describedby="app-look-box-help"
                    @change="change({ readableBox: ($event.target as HTMLInputElement).checked })"
                >
                {{ messages.look.readableBox }}
            </label>
            <p
                id="app-look-box-help"
                class="look-muted help"
            >{{ messages.look.readableBoxHelp }}</p>
        </fieldset>

        <fieldset>
            <legend>{{ messages.look.font }}</legend>
            <label class="row">
                <span>{{ messages.look.font }}</span>
                <select
                    :value="look.font"
                    @change="change({ font: ($event.target as HTMLSelectElement).value as AppLook['font'] })"
                >
                    <option
                        v-for="font in FONT_CHOICES"
                        :key="font"
                        :value="font"
                        :style="{ fontFamily: FONT_STACKS[font] }"
                    >{{ messages.look.fontNames[font] }}</option>
                </select>
            </label>
            <ColourField
                :model-value="look.textColour"
                :label="messages.look.textColour"
                @update:model-value="colour => change({ textColour: colour })"
            />
            <ColourField
                :model-value="look.accentColour"
                :label="messages.look.accentColour"
                @update:model-value="colour => change({ accentColour: colour })"
            />
        </fieldset>

        <fieldset>
            <legend>{{ messages.look.border }}</legend>
            <ColourField
                :model-value="look.borderColour"
                :label="messages.look.borderColour"
                @update:model-value="colour => change({ borderColour: colour })"
            />
            <label class="row">
                <span>{{ messages.look.borderKind }}</span>
                <select
                    :value="look.borderKind"
                    @change="change({ borderKind: ($event.target as HTMLSelectElement).value as AppLook['borderKind'] })"
                >
                    <option
                        v-for="kind in BORDER_KINDS"
                        :key="kind"
                        :value="kind"
                    >{{ messages.look.borderKinds[kind] }}</option>
                </select>
            </label>
        </fieldset>

        <p
            class="contrast"
            :class="{ low: contrastLines.isLow }"
            role="status"
        >
            <template
                v-for="(line, index) in contrastLines.lines"
                :key="index"
            ><br v-if="index > 0">{{ line }}</template>
        </p>

        <footer class="look-footer">
            <button
                type="button"
                class="button"
                :disabled="isDefaultPreset"
                @click="resetToDefault"
            >{{ messages.look.backToDefault }}</button>
            <button
                type="button"
                class="button primary"
                @click="close"
            >{{ messages.look.close }}</button>
        </footer>
    </dialog>
</template>

<style scoped>
.app-look {
  box-sizing: border-box;
  width: min(640px, calc(100vw / var(--interface-scale, 1) - 32px));
  max-height: calc(100vh / var(--interface-scale, 1) - 32px);
  padding: 20px 24px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 10px;
  background: var(--look-ground);
  font: 15px/1.5 var(--look-font);
  color: var(--look-text);
}

.app-look::backdrop {
  background: rgb(0 0 0 / 0.6);
}

.look-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
}

h2 {
  margin: 0;
  font-size: 22px;
  color: var(--look-accent);
}

h3 {
  margin: 20px 0 8px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--look-muted);
}

.look-muted {
  margin: 4px 0;
  color: var(--look-muted);
}

.help {
  margin-top: 0;
  font-size: 14px;
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 6px;
  border: var(--look-control-border);
  border-radius: 6px;
  background: var(--look-surface);
  font: inherit;
  color: var(--look-text);
  cursor: pointer;
}

.preset[aria-pressed='true'] {
  border-color: var(--look-focus);
  outline: 2px solid var(--look-focus);
  outline-offset: -1px;
  font-weight: 600;
}

/* The ground, as behind the screens (appLook.css), in the preset's own variables. */
.swatch {
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  width: 36px;
  height: 28px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 4px;
  font-family: var(--look-font);
  font-size: 14px;
  font-weight: 600;
  color: var(--look-text);
}

.swatch::before {
  border-radius: 3px;
}

.swatch > span {
  position: relative;
}

fieldset {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0 0 12px;
  padding: 8px 12px 12px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 6px;
}

legend {
  padding: 0 4px;
  font-weight: 600;
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}

.corners {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, max-content));
  gap: 8px 24px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.check {
  display: flex;
  align-items: center;
  gap: 8px;
}

select {
  padding: 4px 6px;
  border: var(--look-control-border);
  border-radius: 4px;
  background: var(--look-surface);
  font: inherit;
  color: var(--look-text);
}

.contrast {
  margin: 0 0 12px;
  font-size: 14px;
  color: var(--look-soft);
}

.contrast.low {
  color: var(--look-warning);
}

.look-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}

.app-look :focus-visible {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}
</style>
