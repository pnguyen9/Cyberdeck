<script setup lang="ts">
import { LanguageSelect } from '@cyberdeck/stage'
import { useLanguageChoice } from './languageChoice'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

/** Cyberdeck's language, the system's or one the author picks, with its label. */
const { choice, choose } = useLanguageChoice()
const text = useCyberdeckMessages('app')
</script>

<template>
    <label class="language-field">
        <span>{{ text.language }}</span>
        <LanguageSelect
            :model-value="choice"
            @update:model-value="choose"
        />
    </label>
</template>
