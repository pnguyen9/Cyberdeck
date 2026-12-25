<script setup lang="ts">
import { useObservedSize } from '@cyberdeck/stage'
import { useTemplateRef } from 'vue'
import { useEditorSurroundings } from './editorSurroundings'

/**
 * Content wider than its place, scrolled sideways by a bar that stays at the bottom of the window while the content
 * goes on below it: the author reaches the bar without scrolling down to the content's end.
 */
defineSlots<{ default: () => unknown }>()
const content = useTemplateRef<HTMLElement>('content')
const inner = useTemplateRef<HTMLElement>('inner')
const bar = useTemplateRef<HTMLElement>('bar')
const innerSize = useObservedSize(inner)
const scroll = useEditorSurroundings().sidewaysScroll({ content: () => content.value, bar: () => bar.value })
</script>

<template>
    <div
        ref="content"
        class="content"
        tabindex="-1"
        @scroll="scroll.contentScrolled"
    >
        <div
            ref="inner"
            class="inner"
        >
            <slot />
        </div>
    </div>
    <div
        ref="bar"
        class="bar"
        aria-hidden="true"
        tabindex="-1"
        @scroll="scroll.barScrolled"
    >
        <div
            class="extent"
            :style="{ width: `${innerSize?.width ?? 0}px` }"
        />
    </div>
</template>

<style scoped>
.content {
  overflow-x: auto;
  scrollbar-width: none;
}

/* As wide as its place, or as what it holds once that cannot shrink further. The margin inside holds the focus outline. */
.inner {
  box-sizing: border-box;
  width: 100%;
  min-width: min-content;
  padding: 12px;
}

.bar {
  position: sticky;
  bottom: 0;
  overflow-x: auto;
  overflow-y: hidden;
  border-radius: 0 0 8px 8px;
  background: var(--look-surface);
}

.extent {
  height: 1px;
}
</style>
