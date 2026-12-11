<script setup lang="ts">
import { languageName, languagesOf, type LeftOutChapters } from '@cyberdeck/core'
import { useLocale, useMessages } from '@cyberdeck/stage'
import { computed, ref } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { detailsMessages } from '../i18n/detailsMessages'
import { useEditorSettings } from '../settings/editorSettings'
import { languageLabel } from '../i18n/languageNames'
import { useEditorSurroundings } from './editorSurroundings'
import { useProjectModel } from './projectModel'
import { formatSize, safeFileName, usePreparedDownload } from './preparedDownload'

const { open, project, chapters, scenes, everyText, language, act } = useProjectModel()
const release = ref('1.0')
const excludedChapterIds = ref<string[]>([])
/** What players see of the chapters left out: their titles, how many there are, or nothing. */
const leftOutChapters = ref<LeftOutChapters>('counted')
const LEFT_OUT_CHOICES: readonly LeftOutChapters[] = ['named', 'counted', 'hidden']
const { now, textboxLayout: layout, downloadLinks } = useEditorSurroundings()
const download = usePreparedDownload(downloadLinks)
const textDownload = usePreparedDownload(downloadLinks)
const locale = useLocale()
const text = useMessages(detailsMessages)
const common = useMessages(commonMessages)

const included = computed(() => chapters.value.filter(chapter => !excludedChapterIds.value.includes(chapter.id)))
const sceneTitles = computed(() => scenes.value.map(scene => scene.title ?? ''))

/**
 * The story's languages, each with the chapters shipped and scenes it has no text for yet: a
 * language players get has every one. The first always goes.
 */
const excludedLanguages = ref<string[]>([])
const languages = computed(() => {
    const shippedIds = new Set([...included.value.map(chapter => chapter.id), ...scenes.value.map(scene => scene.id)])

    return languagesOf(project.value).map((code, index) => {
        const missing = everyText.value
            .filter(view => view.language === code && view.hollow === true && shippedIds.has(view.id))
            .map(view => view.title ?? common.value.untitledChapter)

        return { code, isFirst: index === 0, missing }
    })
})
/** The story's first language always goes: chapters it lacks must be written, or left out of the game. */
const firstLanguageMissing = computed(() => languages.value[0]?.missing ?? [])
const shippedLanguages = computed(() =>
    languages.value
        .filter(entry => entry.isFirst || (entry.missing.length === 0 && !excludedLanguages.value.includes(entry.code)))
        .map(entry => entry.code))

function setLanguageShipped(code: string, isShipped: boolean) {
    const others = excludedLanguages.value.filter(excluded => excluded !== code)

    excludedLanguages.value = isShipped ? others : [...others, code]
    download.forget()
}
const canExport = computed(() => included.value.length > 0 && release.value.trim() !== '' && firstLanguageMissing.value.length === 0)

function setIncluded(chapterId: string, isIncluded: boolean) {
    const others = excludedChapterIds.value.filter(excluded => excluded !== chapterId)

    excludedChapterIds.value = isIncluded ? others : [...others, chapterId]
    download.forget()
}

const settings = useEditorSettings()

function exportStoryText() {
    textDownload.offer(
        `${safeFileName(project.value.name, locale.value)}.txt`,
        open.exportText(null, settings.value.paragraphsAsWritten ? layout : null),
    )
}

function exportGame() {
    const releaseLabel = release.value.trim()
    const wholeGame = included.value.length === chapters.value.length
    const suffix = wholeGame ? '' : ` - ${included.value.map(chapter => chapter.title ?? common.value.untitled).join(', ')}`

    return act(async () => {
        const bytes = await open.exportGame(
            releaseLabel,
            included.value.map(chapter => chapter.id),
            now(),
            shippedLanguages.value,
            leftOutChapters.value,
        )

        download.offer(`${safeFileName(`${project.value.name} ${releaseLabel}${suffix}`, locale.value)}.zip`, bytes)
    })
}
</script>

<template>
    <section class="export">
        <p class="muted">
            {{ text.exportIntro }}
        </p>
        <label class="field release">
            <span>{{ text.release }}</span>
            <input
                v-model="release"
                class="text-input"
                maxlength="40"
                @input="download.forget()"
            >
        </label>
        <fieldset class="chapters">
            <legend>{{ text.chapters }}</legend>
            <p
                v-if="chapters.length === 0"
                class="muted"
            >{{ text.noChapters }}</p>
            <label
                v-for="chapter in chapters"
                :key="chapter.id"
                class="chapter"
            >
                <input
                    type="checkbox"
                    :checked="!excludedChapterIds.includes(chapter.id)"
                    @change="setIncluded(chapter.id, ($event.target as HTMLInputElement).checked)"
                >
                {{ chapter.title ?? common.untitledChapter }}
            </label>
            <div
                v-if="included.length < chapters.length"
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
                        v-model="leftOutChapters"
                        type="radio"
                        :value="choice"
                        @change="download.forget()"
                    >
                    {{ text.leftOut[choice] }}
                </label>
            </div>
            <p
                v-if="scenes.length > 0"
                class="muted"
            >
                {{ text.scenesToo(sceneTitles) }}
            </p>
        </fieldset>
        <fieldset
            v-if="languages.length > 1"
            class="chapters"
        >
            <legend>{{ text.languages }}</legend>
            <label
                v-for="entry in languages"
                :key="entry.code"
                class="chapter"
            >
                <input
                    type="checkbox"
                    :checked="shippedLanguages.includes(entry.code)"
                    :disabled="entry.isFirst || entry.missing.length > 0"
                    @change="setLanguageShipped(entry.code, ($event.target as HTMLInputElement).checked)"
                >
                {{ languageLabel(entry.code, locale) }}
                <span
                    v-if="entry.missing.length > 0"
                    :class="entry.isFirst ? 'warning' : 'muted'"
                >· {{ entry.isFirst ? text.firstLanguageLacks(entry.missing) : text.notWrittenYet(entry.missing) }}</span>
                <span
                    v-else-if="entry.isFirst"
                    class="muted"
                >· {{ text.firstLanguage }}</span>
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
                {{ common.download(download.prepared.value.fileName) }}
                <span class="muted">({{ formatSize(download.prepared.value.byteSize, locale) }})</span>
            </a>
        </div>

        <h2 class="section-title">{{ text.asText }}</h2>
        <p class="muted">
            {{ text.asTextIntro }}
        </p>
        <fieldset
            class="paragraphs"
            @change="textDownload.forget()"
        >
            <legend>{{ text.paragraphs }}</legend>
            <label><input
                v-model="settings.paragraphsAsWritten"
                type="radio"
                :value="false"
            > {{ text.onePagePerParagraph }}</label>
            <label><input
                v-model="settings.paragraphsAsWritten"
                type="radio"
                :value="true"
            > {{ text.paragraphsAsWritten }}</label>
        </fieldset>
        <div class="actions">
            <button
                class="button"
                :disabled="chapters.length === 0"
                @click="exportStoryText"
            >{{ text.exportStoryText(languageName(language, locale) ?? language) }}</button>
            <a
                v-if="textDownload.prepared.value !== null"
                class="download"
                :href="textDownload.prepared.value.url"
                :download="textDownload.prepared.value.fileName"
            >
                {{ common.download(textDownload.prepared.value.fileName) }}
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
