<script setup lang="ts">
import { useLocale, useMessages } from '@cyberdeck/stage'
import { importMessages } from '../i18n/importMessages'
import { storyWords } from '../i18n/storyWords'
import { problemMessage } from '../i18n/problemMessages'
import { useDocumentStarter } from './session/documentStarter'
import { useEditorSurroundings } from './editorSurroundings'
import { useImportDraft } from './importDraft'
import { useProjectModel } from './session/projectModel'
import { IMPORTED_FILE_TYPES, useImportTab, type ImportDestination } from './useImportTab'
import LanguagePicker from './LanguagePicker.vue'
import { useCyberdeckMessages } from '../i18n/messages'

const emit = defineEmits<{ imported: [] }>()
const { startEmptyDocument } = useDocumentStarter()
const { scheduler, textboxLayout } = useEditorSurroundings()
const locale = useLocale()
const text = useMessages(importMessages)
const common = useCyberdeckMessages('common')
const {
    draftText,
    fileName,
    importLanguage,
    destination,
    targetChapterId,
    chapterOptions,
    canTargetChapter,
    preview,
    saidLanguage,
    summaryText,
    scenesText,
    problems,
    errorsText,
    canImport,
    chooseDestination,
    chooseChapter,
    chooseLanguage,
    takeSampleStory,
    editText,
    openFile,
    runImport,
} = useImportTab({
    ...useProjectModel(),
    draft: useImportDraft(),
    scheduler,
    layout: textboxLayout,
    locale: () => locale.value,
    messages: () => text.value,
    common: () => common.value,
    words: () => storyWords[locale.value],
    describeProblem: problem => problemMessage(problem, locale.value),
    onImported: () => emit('imported'),
})
</script>

<template>
    <section class="import">
        <div class="toolbar">
            <label class="button file-button">
                {{ text.openDocument }}
                <input
                    type="file"
                    :accept="IMPORTED_FILE_TYPES"
                    @change="openFile(($event.target as HTMLInputElement).files?.[0])"
                >
            </label>
            <button
                v-if="draftText === ''"
                class="link-button"
                @click="takeSampleStory"
            >{{ text.useSample }}</button>
            <button
                v-if="draftText === ''"
                class="link-button"
                :title="text.startWithoutTextTitle"
                @click="startEmptyDocument('chapter')"
            >{{ text.startWithoutText }}</button>
            <span
                v-if="fileName !== null"
                class="muted"
            >{{ fileName }}</span>
        </div>
        <textarea
            :value="draftText"
            class="text-input source"
            spellcheck="false"
            :aria-label="text.textToImport"
            :placeholder="text.placeholder"
            @input="editText(($event.target as HTMLTextAreaElement).value)"
        />

        <div
            v-if="preview !== null"
            class="destination"
        >
            <LanguagePicker
                v-if="saidLanguage === null"
                :model-value="importLanguage"
                :label="text.textLanguage"
                @update:model-value="chooseLanguage"
            />
            <p
                v-else
                class="field said-language"
            >
                <span>{{ text.textLanguage }}</span>
                <span>{{ saidLanguage }} <span class="muted">· {{ text.languageSaid }}</span></span>
            </p>
            <label class="field">
                <span>{{ text.importAs }}</span>
                <select
                    class="text-input"
                    :value="destination"
                    @change="chooseDestination(($event.target as HTMLSelectElement).value as ImportDestination)"
                >
                    <option value="newChapters">{{ text.newChapters }}</option>
                    <option
                        value="endOfChapter"
                        :disabled="!canTargetChapter"
                    >{{ text.endOfChapter }}</option>
                    <option
                        value="replaceChapter"
                        :disabled="!canTargetChapter"
                    >{{ text.replaceChapter }}</option>
                </select>
            </label>
            <label
                v-if="destination !== 'newChapters'"
                class="field"
            >
                <span>{{ text.chapter }}</span>
                <select
                    class="text-input"
                    :value="targetChapterId ?? ''"
                    @change="chooseChapter(($event.target as HTMLSelectElement).value)"
                >
                    <option
                        v-for="chapter in chapterOptions"
                        :key="chapter.id"
                        :value="chapter.id"
                    >{{ chapter.title }}</option>
                </select>
            </label>
        </div>

        <p
            v-if="summaryText !== null"
            class="muted"
        >
            {{ summaryText }}
        </p>

        <p
            v-if="scenesText !== null"
            class="muted"
        >
            {{ scenesText }}
        </p>

        <ul
            v-if="problems.length > 0"
            class="problems"
        >
            <li
                v-for="(problem, problemIndex) in problems"
                :key="problemIndex"
                :class="problem.severity"
            >
                <template
                    v-if="problem.lineLabel !== null"
                ><strong>{{ problem.lineLabel }}</strong> — </template>{{ problem.text }}
            </li>
        </ul>

        <div class="import-actions">
            <button
                class="button primary"
                :disabled="!canImport"
                @click="runImport"
            >{{ text.import }}</button>
            <span
                v-if="errorsText !== null"
                class="error"
            >{{ errorsText }}</span>
        </div>
    </section>
</template>

<style scoped>
.import {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar,
.destination,
.import-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

.destination .field {
  min-width: 220px;
}

.source {
  min-height: 420px;
  font: 15px/1.6 ui-monospace, monospace;
}

.problems {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
  list-style: none;
}


p {
  margin: 0;
}
</style>
