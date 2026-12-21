<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'

/**
 * A card's name on its plate, in the element `tag` names: on up to two lines, cut short with an ellipsis past them.
 * While the pointer is on the name, or while `isWhole`, a name cut short shows whole where its two lines stand, in a
 * smaller font on up to three lines, as wide as the card allows: from `--card-name-left` to `--card-name-right` of the
 * nearest card positioned around it, over its picture, never over the gauges under the name. Screen readers always
 * read the name whole, the copy drawn over it being hidden from them.
 */
const props = withDefaults(defineProps<{ name: string; tag?: 'p' | 'h3'; isWhole?: boolean }>(), { tag: 'p', isWhole: false })
const clamped = useTemplateRef<HTMLElement>('clamped')
const isPointed = ref(false)
/** Whether the two lines cut the name short, measured as the whole name is asked for. */
const isCut = ref(false)
const isAsked = computed(() => props.isWhole || isPointed.value)

watch([isAsked, () => props.name], () => {
    const element = clamped.value

    isCut.value = isAsked.value && element !== null && element.scrollHeight > element.clientHeight + 1
}, { flush: 'post' })
</script>

<template>
    <component
        :is="tag"
        class="card-name"
        @pointerenter="isPointed = true"
        @pointerleave="isPointed = false"
    >
        <span
            v-if="isAsked && isCut"
            class="whole-name"
            :data-name="name"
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
 * Left at its place in the flow, before the name, its top is the name's; three of its lines fit in the name's two.
 * The text is drawn by the style alone, empty for screen readers and for the plate's text, and it lets clicks through
 * to the card.
 */
.whole-name {
  position: absolute;
  right: var(--card-name-right, 0px);
  left: var(--card-name-left, 0px);
  z-index: 2;
  height: 3.3em;
  display: -webkit-box;
  overflow: hidden;
  padding: 0 4px;
  border-radius: 6px;
  background: #080a10;
  font-size: 0.7em;
  line-height: 1.1;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  pointer-events: none;
}

.whole-name::before {
  content: attr(data-name);
  content: attr(data-name) / '';
}
</style>
