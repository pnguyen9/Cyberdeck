<script setup lang="ts">
import { useLocale } from '@cyberdeck/stage'
import { onMounted, useId, useTemplateRef } from 'vue'
import { useLanguagePicker } from './useLanguagePicker'

/**
 * A field to pick a language. It opens the whole list, which narrows as the author types a name or a
 * code. The name may be in the editor's language or in the language's own. A regional code, such as
 * `pt-BR`, is taken when typed in full. A language is taken as soon as the text names one. Enter
 * then goes to the form around the field.
 */
const props = defineProps<{ modelValue: string; label: string; isFocused?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [code: string] }>()
const locale = useLocale()
const listId = useId()
const field = useTemplateRef<HTMLInputElement>('field')
const { choices, typed, takeTyped, settle } = useLanguagePicker({
    code: () => props.modelValue,
    locale: () => locale.value,
    pick: code => emit('update:modelValue', code),
})

onMounted(() => {
    if (props.isFocused) {
        field.value?.focus()
    }
})
</script>

<template>
    <label class="field language-picker">
        <span>{{ label }}</span>
        <input
            ref="field"
            v-model="typed"
            class="text-input"
            :list="listId"
            autocomplete="off"
            spellcheck="false"
            @focus="($event.target as HTMLInputElement).select()"
            @input="takeTyped"
            @change="takeTyped(); settle()"
        >
        <datalist :id="listId">
            <option
                v-for="choice in choices"
                :key="choice.code"
                :value="choice.label"
            />
        </datalist>
    </label>
</template>
