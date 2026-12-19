<script setup lang="ts">
/** A short message over the stage, which fades in and out. */
defineProps<{
    message: string | null
    /** During a walk or a street, the notice stands low, over the message box, so that it leaves the view ahead clear. */
    isBelowView?: boolean
}>()
</script>

<template>
    <Transition name="notice">
        <div
            v-if="message !== null"
            class="notice"
            :class="{ 'below-view': isBelowView }"
            role="status"
        >{{ message }}</div>
    </Transition>
</template>

<style scoped>
.notice {
  position: absolute;
  top: calc(40px + var(--party-above, 0px));
  left: 50%;
  transform: translateX(-50%);
  padding: 16px 32px;
  border: 1px solid rgb(120 220 255 / 0.5);
  border-radius: 10px;
  background: rgb(8 10 16 / 0.9);
  font: 28px/1.3 system-ui, sans-serif;
  color: #e6e9ef;
  pointer-events: none;
}

.notice.below-view {
  top: auto;
  bottom: 72px;
}

.notice-enter-active,
.notice-leave-active {
  transition: opacity 0.3s ease;
}

.notice-enter-from,
.notice-leave-to {
  opacity: 0;
}
</style>
