<script setup lang="ts">
import type { PageLayout } from '@cyberdeck/core'
import { useLocale } from '@cyberdeck/stage'
import { computed, useId, useTemplateRef } from 'vue'
import { useShortcuts } from '../shortcuts/shortcutStore'
import { TAG_TEMPLATES_BY_GROUP } from './tagTemplates'
import type { TagVocabulary } from './tagText'
import { useTextFields } from './textField'
import { useTagTextEditor } from './useTagTextEditor'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/**
 * Text where tags are drawn as chips, like names tagged in a post. The text field keeps the text,
 * the caret, the selection, undo and pasting. A layer behind it, laid out the same way, draws the
 * text with each `[…]` as a chip. Backspace and Delete remove a chip whole, the arrows step over it,
 * and clicking into one edits it. Typing `[` suggests what may follow.
 */
const props = defineProps<{ vocabulary: TagVocabulary; layout: PageLayout; label: string; placeholder?: string }>()
const text = defineModel<string>({ required: true })
const emit = defineEmits<{ submit: []; cancel: [] }>()
const { shortcuts } = useShortcuts()
const locale = useLocale()
const messages = useCyberdeckMessages('tagText')
const createTextField = useTextFields()

const field = useTemplateRef<HTMLTextAreaElement>('field')
const mirror = useTemplateRef<HTMLDivElement>('mirror')
const caretMarker = useTemplateRef<HTMLSpanElement>('caretMarker')

const editor = useTagTextEditor({
    text,
    field: createTextField({ field: () => field.value, layer: () => mirror.value, caretMarker: () => caretMarker.value }),
    vocabulary: () => props.vocabulary,
    layout: () => props.layout,
    locale: () => locale.value,
    shortcuts: () => shortcuts.value,
    messages: () => messages.value,
    submit: () => emit('submit'),
    cancel: () => emit('cancel'),
})
const { hasFocus, completion, chosenIndex, isMenuOpen, completionPosition, pieces, caretProblem, tagHint } = editor

/** The suggestions are tied to the field, which names the chosen one, so that a screen reader reads it out. */
const completionId = useId()
const optionId = (index: number) => `${completionId}-${String(index)}`
const isCompletionShown = computed(() => completion.value !== null && hasFocus.value)

function onKeydown(event: KeyboardEvent) {
    const use = editor.pressKey(event)

    if (use !== 'unused') {
        event.preventDefault()
    }

    if (use === 'usedHere') {
        event.stopPropagation()
    }
}

defineExpose({ focus: () => field.value?.focus() })
</script>

<template>
    <div class="tag-editor">
        <div class="toolbar">
            <div class="insert">
                <button
                    class="button small"
                    type="button"
                    :aria-expanded="isMenuOpen"
                    @click="editor.toggleMenu"
                >{{ messages.insertTag }}</button>
                <div
                    v-if="isMenuOpen"
                    class="menu"
                    role="menu"
                >
                    <template
                        v-for="{ group, templates } in TAG_TEMPLATES_BY_GROUP"
                        :key="group"
                    >
                        <p class="menu-group">{{ messages.templateGroups[group] }}</p>
                        <button
                            v-for="template in templates"
                            :key="template.id"
                            class="menu-item"
                            type="button"
                            role="menuitem"
                            @mousedown.prevent
                            @click="editor.insertTemplate(template.text)"
                        >
                            {{ messages.templates[template.id] }}
                        </button>
                    </template>
                </div>
            </div>
            <span class="muted hint">{{ messages.orType }} <kbd>[</kbd></span>
        </div>

        <div class="area">
            <div
                ref="mirror"
                class="mirror"
                aria-hidden="true"
            >
                <template
                    v-for="(piece, index) in pieces"
                    :key="index"
                >
                    <span
                        v-if="piece.type === 'caret'"
                        ref="caretMarker"
                        class="caret-marker"
                    />
                    <span v-else-if="piece.type === 'text'">{{ piece.text }}</span>
                    <span
                        v-else
                        class="chip"
                        :class="[piece.kind, { invalid: piece.problem !== null }]"
                    >{{ piece.before }}<span
                        v-if="piece.hasCaret"
                        ref="caretMarker"
                        class="caret-marker"
                    />{{ piece.after }}</span>
                </template>
            </div>
            <textarea
                ref="field"
                :value="text"
                class="field"
                spellcheck="true"
                :aria-label="label"
                :placeholder="placeholder"
                aria-autocomplete="list"
                :aria-controls="isCompletionShown ? completionId : undefined"
                :aria-activedescendant="isCompletionShown ? optionId(chosenIndex) : undefined"
                @input="editor.input(($event.target as HTMLTextAreaElement).value)"
                @keydown="onKeydown"
                @keyup="editor.keyReleased"
                @click="editor.refreshCaret"
                @focus="editor.focus"
                @blur="editor.blur"
                @scroll="editor.followScroll"
            />
            <ul
                v-if="completion !== null && hasFocus"
                :id="completionId"
                class="completion"
                role="listbox"
                :aria-label="messages.suggestions"
                :style="{ left: `${completionPosition.left}px`, top: `${completionPosition.top}px` }"
            >
                <li
                    v-for="(item, index) in completion.items"
                    :id="optionId(index)"
                    :key="item.label"
                    role="option"
                    :aria-selected="index === chosenIndex"
                    :class="{ chosen: index === chosenIndex }"
                    @mousedown.prevent="editor.accept(index)"
                >
                    <span class="item-label">{{ item.label }}</span>
                    <span class="item-detail">{{ item.detail }}</span>
                </li>
            </ul>
        </div>
        <p
            v-if="caretProblem !== null"
            class="chip-problem"
            role="status"
        >{{ caretProblem }}</p>
        <p
            v-else-if="tagHint !== null"
            class="muted hint tag-hint"
        >{{ tagHint }}</p>
    </div>
</template>

<style scoped>
.tag-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.insert {
  position: relative;
}

.menu {
  position: absolute;
  z-index: 3;
  top: calc(100% + 4px);
  left: 0;
  display: flex;
  flex-direction: column;
  min-width: 190px;
  padding: 6px 0;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 6px;
  background: var(--look-ground);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.5);
}

.menu-group {
  margin: 6px 12px 2px;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--look-muted);
}

.menu-item {
  padding: 4px 12px;
  border: 0;
  background: none;
  font: inherit;
  font-size: 14px;
  color: var(--look-text);
  text-align: left;
  cursor: pointer;
}

.menu-item:hover,
.menu-item:focus-visible {
  background: var(--look-accent-fill);
  color: var(--look-accent);
}

.hint {
  font-size: 13px;
}

/* The field and the layer behind it share every measure, so that the drawn text stays under the caret. */
.area {
  position: relative;
}

.mirror,
.field {
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid transparent;
  font: 14px/1.6 ui-monospace, monospace;
  letter-spacing: normal;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  tab-size: 4;
}

.mirror {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: var(--look-text);
  pointer-events: none;
}

.field {
  position: relative;
  display: block;
  min-height: 160px;
  border-color: var(--look-border-colour);
  border-radius: 6px;
  background: transparent;
  color: transparent;
  caret-color: var(--look-text);
  resize: vertical;
}

.field::placeholder {
  color: var(--look-muted);
}

.field:focus {
  outline: none;
  border-color: var(--look-accent);
}

.field::selection {
  background: color-mix(in srgb, var(--look-accent) 30%, transparent);
}

/* Chips are drawn without changing the width of a single character. */
.chip {
  border-radius: 4px;
  box-shadow: 0 0 0 1px currentcolor;
}

.chip.stage {
  background: color-mix(in srgb, var(--look-teal) 14%, transparent);
  color: var(--look-teal);
}

.chip.character {
  background: color-mix(in srgb, var(--look-violet) 16%, transparent);
  color: var(--look-violet);
}

.chip.control {
  background: color-mix(in srgb, var(--look-amber) 14%, transparent);
  color: var(--look-amber);
}

.chip.pause {
  background: color-mix(in srgb, var(--look-blue) 14%, transparent);
  color: var(--look-blue);
}

.chip.invalid {
  background: color-mix(in srgb, var(--look-error) 20%, transparent);
  color: var(--look-error);
  text-decoration: underline wavy;
}

.caret-marker {
  display: inline-block;
  width: 0;
  height: 1em;
}

.completion {
  position: absolute;
  z-index: 3;
  min-width: 200px;
  max-width: 320px;
  margin: 0;
  padding: 4px 0;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 6px;
  background: var(--look-ground);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.5);
  list-style: none;
}

.completion li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 3px 10px;
  font-size: 14px;
  cursor: pointer;
}

.completion li.chosen {
  background: var(--look-accent-fill);
  color: var(--look-accent);
}

.item-detail {
  color: var(--look-muted);
  font-size: 12px;
}

.chip-problem {
  margin: 0;
  font-size: 13px;
  color: var(--look-error);
}

kbd {
  font: 12px/1 ui-monospace, monospace;
}
</style>
