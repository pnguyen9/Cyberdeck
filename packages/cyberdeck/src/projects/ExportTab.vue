<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@cyberdeck/stage'
import { useEditorSettings } from '../settings/editorSettings'
import { useEditorSurroundings } from './editorSurroundings'
import { useProjectModel } from './session/projectModel'
import { LEFT_OUT_CHOICES, useExportTab } from './useExportTab'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

const model = useProjectModel()
const { chapters } = model
const { now, textboxLayout, downloadLinks } = useEditorSurroundings()
const { settings, change: changeSettings } = useEditorSettings()
const locale = useLocale()
const text = useCyberdeckMessages('details')
const common = useCyberdeckMessages('common')
const {
    release,
    leftOutChapters,
    chapterChoices,
    isLeavingOut,
    scenesText,
    dungeonsText,
    languageChoices,
    canExport,
    storyTextLabel,
    download,
    downloadSize,
    textDownload,
    editRelease,
    setIncluded,
    chooseLeftOut,
    setLanguageShipped,
    chooseParagraphsAsWritten,
    exportStoryText,
    exportGame,
} = useExportTab({
    ...model,
    now,
    layout: textboxLayout,
    downloadLinks,
    paragraphsAsWritten: () => settings.value.paragraphsAsWritten,
    changeParagraphsAsWritten: asWritten => changeSettings({ paragraphsAsWritten: asWritten }),
    locale: () => locale.value,
    messages: () => text.value,
    common: () => common.value,
})

/** The release as v-model writes it, so that a character composed by an input method arrives whole. */
const releaseField = computed({ get: () => release.value, set: editRelease })
</script>

<template>
    <section class="export">
        <p class="muted">
            {{ text.exportIntro }}
        </p>
        <label class="field release">
            <span>{{ text.release }}</span>
            <input
                v-model="releaseField"
                class="text-input"
                maxlength="40"
            >
        </label>
        <fieldset class="chapters">
            <legend>{{ text.chapters }}</legend>
            <p
                v-if="chapters.length === 0"
                class="muted"
            >{{ text.noChapters }}</p>
            <label
                v-for="chapter in chapterChoices"
                :key="chapter.id"
                class="chapter"
            >
                <input
                    type="checkbox"
                    :checked="chapter.isIncluded"
                    @change="setIncluded(chapter.id, ($event.target as HTMLInputElement).checked)"
                >
                {{ chapter.title }}
            </label>
            <p
                v-if="scenesText !== null"
                class="muted carried"
            >
                {{ scenesText }}
            </p>
            <p
                v-if="dungeonsText !== null"
                class="muted carried"
            >
                {{ dungeonsText }}
            </p>
            <div
                v-if="isLeavingOut"
                class="left-out"
                role="radiogroup"
                :aria-label="text.leftOutChapters"
            >
                <span>{{ text.leftOutChapters }}</span>
                <label
                    v-for="choice in LEFT_OUT_CHOICES"
                    :key="choice"
                    class="chapter"
                >
                    <input
                        type="radio"
                        :value="choice"
                        :checked="leftOutChapters === choice"
                        @change="chooseLeftOut(choice)"
                    >
                    {{ text.leftOut[choice] }}
                </label>
            </div>
        </fieldset>
        <fieldset
            v-if="languageChoices.length > 1"
            class="chapters"
        >
            <legend>{{ text.languages }}</legend>
            <label
                v-for="entry in languageChoices"
                :key="entry.code"
                class="chapter"
            >
                <input
                    type="checkbox"
                    :checked="entry.isShipped"
                    :disabled="entry.isLocked"
                    @change="setLanguageShipped(entry.code, ($event.target as HTMLInputElement).checked)"
                >
                {{ entry.label }}
                <span
                    v-if="entry.note !== null"
                    :class="entry.isWarning ? 'warning' : 'muted'"
                >· {{ entry.note }}</span>
            </label>
        </fieldset>
        <div class="actions">
            <button
                class="button primary"
                :disabled="!canExport"
                @click="exportGame"
            >{{ text.export }}</button>
            <a
                v-if="download.prepared.value !== null"
                class="download"
                :href="download.prepared.value.url"
                :download="download.prepared.value.fileName"
            >
                {{ common.download({ fileName: download.prepared.value.fileName }) }}
                <span class="muted">({{ downloadSize }})</span>
            </a>
        </div>

        <h2 class="section-title">{{ text.asText }}</h2>
        <p class="muted">
            {{ text.asTextIntro }}
        </p>
        <fieldset class="paragraphs">
            <legend>{{ text.paragraphs }}</legend>
            <label><input
                type="radio"
                name="paragraphs"
                :checked="!settings.paragraphsAsWritten"
                @change="chooseParagraphsAsWritten(false)"
            > {{ text.onePagePerParagraph }}</label>
            <label><input
                type="radio"
                name="paragraphs"
                :checked="settings.paragraphsAsWritten"
                @change="chooseParagraphsAsWritten(true)"
            > {{ text.paragraphsAsWritten }}</label>
        </fieldset>
        <div class="actions">
            <button
                class="button"
                :disabled="chapters.length === 0"
                @click="exportStoryText"
            >{{ storyTextLabel }}</button>
            <a
                v-if="textDownload.prepared.value !== null"
                class="download"
                :href="textDownload.prepared.value.url"
                :download="textDownload.prepared.value.fileName"
            >
                {{ common.download({ fileName: textDownload.prepared.value.fileName }) }}
            </a>
        </div>
    </section>
</template>

<style scoped>
.export {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 720px;
}

.release {
  max-width: 240px;
}

.chapters,
.paragraphs {
  margin: 0;
  padding: 8px 16px 12px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
}

.paragraphs {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

legend {
  padding: 0 4px;
  font-size: 14px;
  color: var(--look-soft);
}

.chapter {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 2px 0;
}

.carried {
  margin-top: 6px;
}

.left-out {
  display: flex;
  flex-direction: column;
  margin-top: 8px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

p {
  margin: 0;
}
</style>
