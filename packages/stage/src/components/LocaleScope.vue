<script setup lang="ts">
import { computed } from 'vue'
import { provideLocale, type Locale } from '../i18n/locale'

/** The screens in its slot speak `locale`, whatever the application around them speaks: a game's, in its story's language. */
const props = defineProps<{ locale: Locale }>()

provideLocale(computed(() => props.locale))
</script>

<template>
    <slot />
</template>
