<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'

/**
 * A card's name on its plate, in the element `tag` names: on up to two lines, cut short with an ellipsis past them.
 * While the pointer is on the name, or while `isWhole`, a name cut short shows whole from where its two lines start, in
 * the plate's own font, as wide as the card allows: from `--card-name-left` to `--card-name-right` of the nearest card
 * positioned around it, over its picture. It takes as many lines as the card has room for below, down to the gauges
 * that follow the name, or to the card's bottom when none does, never over them, and at least the name's two lines;
 * a name longer still is cut short at the last of them.
 * Screen readers always read the name whole, the copy drawn over it being hidden from them.
 */
const props = withDefaults(defineProps<{ name: string; tag?: 'p' | 'h3'; isWhole?: boolean }>(), { tag: 'p', isWhole: false })
const plate = useTemplateRef<HTMLElement>('plate')
const clamped = useTemplateRef<HTMLElement>('clamped')
const isPointed = ref(false)
/** Whether the two lines cut the name short, measured as the whole name is asked for. */
const isCut = ref(false)
/** How many lines the whole name may take, measured with `isCut`. */
const wholeLines = ref(2)
const isAsked = computed(() => props.isWhole || isPointed.value)

/** The lines of the name's height that fit from its top down to what follows it on the card, or to the card's bottom. */
function linesOfRoom(root: HTMLElement, name: HTMLElement): number {
    const nameBox = name.getBoundingClientRect()
    const lineHeight = name.offsetHeight / 2
    const scale = nameBox.height / name.offsetHeight
    const card = root.offsetParent
    const cardBottom = card === null ? nameBox.bottom : card.getBoundingClientRect().top + (card.clientTop + card.clientHeight) * scale
    const roomBottom = root.nextElementSibling?.getBoundingClientRect().top ?? cardBottom

    return Math.max(2, Math.floor((roomBottom - nameBox.top) / scale / lineHeight))
}

watch([isAsked, () => props.name], () => {
    const root = plate.value
    const name = clamped.value

    isCut.value = isAsked.value && root !== null && name !== null && name.scrollHeight > name.clientHeight + 1
    wholeLines.value = isCut.value && root !== null && name !== null ? linesOfRoom(root, name) : 2
}, { flush: 'post' })
</script>

<template>
    <component
        :is="tag"
        ref="plate"
        class="card-name"
        @pointerenter="isPointed = true"
        @pointerleave="isPointed = false"
    >
        <span
            v-if="isAsked && isCut"
            class="whole-name"
            :data-name="name"
            :style="{ '-webkit-line-clamp': String(wholeLines), 'line-clamp': String(wholeLines) }"
            aria-hidden="true"
        />
        <span
            ref="clamped"
            class="clamped"
        >{{ name }}</span>
    </component>
</template>

<style scoped>
.card-name {
  pointer-events: auto;
}

.clamped {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

/*
 * Left at its place in the flow, before the name, its top is the name's, in the plate's font and line height; the lines
 * it may take are measured. The text is drawn by the style alone, empty for screen readers and for the plate's text,
 * and it lets clicks through to the card.
 */
.whole-name {
  position: absolute;
  right: var(--card-name-right, 0px);
  left: var(--card-name-left, 0px);
  z-index: 2;
  display: -webkit-box;
  overflow: hidden;
  padding: 0 4px;
  border-radius: 6px;
  background: #080a10;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  pointer-events: none;
}

.whole-name::before {
  content: attr(data-name);
  content: attr(data-name) / '';
}
</style>
