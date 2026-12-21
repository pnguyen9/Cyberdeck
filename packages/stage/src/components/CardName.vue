<script setup lang="ts">
/**
 * A card's name on its plate, in the element `tag` names: on up to two lines, cut short with an ellipsis past them.
 * The whole name shows over the card, on a plate as dark as the card, while the pointer is on the name or while
 * `isWhole`; screen readers always read it whole, the copy drawn over the card being hidden from them.
 */
withDefaults(defineProps<{ name: string; tag?: 'p' | 'h3'; isWhole?: boolean }>(), { tag: 'p', isWhole: false })
</script>

<template>
    <component
        :is="tag"
        class="card-name"
        :class="{ whole: isWhole }"
        :data-name="name"
    >
        <span class="clamped">{{ name }}</span>
    </component>
</template>

<style scoped>
.card-name {
  position: relative;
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
 * The whole name, laid over the clamped one and the gauges under it, letting clicks through to the card. Its text is
 * drawn by the style alone, empty for screen readers, which read the name above.
 */
.card-name::after {
  content: attr(data-name);
  content: attr(data-name) / '';
  position: absolute;
  top: -2px;
  right: -6px;
  left: -6px;
  z-index: 2;
  padding: 2px 6px;
  border-radius: 6px;
  background: #080a10;
  box-shadow: 0 6px 14px rgb(0 0 0 / 0.6);
  overflow-wrap: break-word;
  visibility: hidden;
  pointer-events: none;
}

.card-name:hover::after,
.card-name.whole::after {
  visibility: visible;
}
</style>
