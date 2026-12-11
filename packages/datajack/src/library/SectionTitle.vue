<script setup lang="ts">
/** The title of one of the library's sections: the games, the samples. */
</script>

<template>
    <h2 class="section-title">
        <slot />
    </h2>
</template>

<style scoped>
.section-title {
  margin: 32px 0 0;
  font-size: 22px;
}
</style>
