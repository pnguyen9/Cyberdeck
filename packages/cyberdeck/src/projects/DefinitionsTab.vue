<script setup lang="ts">
import { useLocale, useMessages } from '@cyberdeck/stage'
import TagTextEditor from '../editing/TagTextEditor.vue'
import { cssReasonText } from '../i18n/cssReasons'
import { definitionsMessages } from '../i18n/definitionsMessages'
import { importMessages } from '../i18n/importMessages'
import { indexMessages } from '../i18n/indexMessages'
import { storyWords } from '../i18n/storyWords'
import { problemMessage } from '../i18n/problemMessages'
import { CSS_EXAMPLE, CSS_PLACEHOLDER, TITLE_CARD_STYLES } from './definitions/useStylesCss'
import { useDefinitionsTab } from './definitions/useDefinitionsTab'
import { useEditorNavigation } from './session/editorNavigation'
import { useEditorSurroundings } from './editorSurroundings'
import { useProjectModel } from './session/projectModel'
import UnsavedQuestion from './UnsavedQuestion.vue'
import { useUnsavedChanges } from './unsavedChanges'
import { useCyberdeckMessages } from '../i18n/messages'

const { project, ...model } = useProjectModel()
const { openStoryboard, openIndex } = useEditorNavigation()
const { textboxLayout } = useEditorSurroundings()
const locale = useLocale()
const text = useMessages(definitionsMessages)
const common = useCyberdeckMessages('common')
const lineLabels = useMessages(importMessages)
const indexText = useMessages(indexMessages)
const {
    draft,
    isChanged,
    hasErrors,
    problems,
    vocabulary,
    edit,
    undoChanges,
    save,
    cssDraft,
    isCssChanged,
    isCssTooLong,
    cssTooLongText,
    stylesText,
    leftOut,
    pagesTooLong,
    tooLongText,
    editCss,
    undoCssChanges,
    saveCss,
    local,
    implicit,
    moveHere,
    removeUnused,
    hasChanges,
    isAsking,
    unsavedQuestion,
    canSaveAll,
    ask,
    cancelEditing,
    keepEditing,
    answerSave,
    answerDiscard,
    showTitleCards,
    declare,
} = useDefinitionsTab({
    ...model,
    project,
    layout: textboxLayout,
    messages: () => text.value,
    words: () => storyWords[locale.value],
    describeProblem: problem => problemMessage(problem, locale.value),
    lineLabel: line => lineLabels.value.line(line),
    describeCssReason: why => cssReasonText(why, locale.value),
    usedNowhere: kind => indexText.value.usedNowhere(kind),
})

useUnsavedChanges(() => hasChanges.value, ask)
</script>

<template>
    <section class="definitions">
        <p class="muted intro">
            {{ text.intro }}
        </p>

        <h2 class="section-title">{{ text.inDefinitions }}</h2>
        <UnsavedQuestion
            v-if="isAsking"
            :question="unsavedQuestion"
            :can-save="canSaveAll"
            :cannot-save-reason="text.cannotSave"
            @save="answerSave"
            @discard="answerDiscard"
            @keep="keepEditing"
        />
        <TagTextEditor
            :model-value="draft"
            :vocabulary="vocabulary"
            :layout="textboxLayout"
            :label="text.projectDefinitions"
            :placeholder="text.placeholder"
            @submit="save"
            @update:model-value="edit"
            @cancel="cancelEditing"
        />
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
        <div class="actions">
            <button
                class="button primary"
                :disabled="hasErrors || !isChanged"
                @click="save"
            >{{ common.save }}</button>
            <button
                class="button"
                :disabled="!isChanged"
                @click="undoChanges"
            >{{ text.undoChanges }}</button>
            <span
                v-if="isChanged"
                class="muted"
            >{{ text.notSavedYet }}</span>
        </div>

        <h2 class="section-title">{{ text.cssOfStyles }}</h2>
        <p class="muted">
            {{ text.cssHelpStart }} <code>{{ CSS_EXAMPLE.className }}</code> {{ text.cssHelpDraws }}
            <code>{{ CSS_EXAMPLE.tag }}</code>{{ text.cssHelpClass }}
            <code>{{ text.cssExampleClass }}</code> {{ text.cssHelpEnd }}
        </p>
        <textarea
            :value="cssDraft"
            class="text-input css"
            rows="8"
            spellcheck="false"
            :aria-label="text.cssOfStyles"
            :placeholder="CSS_PLACEHOLDER"
            @input="editCss(($event.target as HTMLTextAreaElement).value)"
        />
        <p
            v-if="stylesText !== null"
            class="muted"
        >{{ stylesText }}</p>
        <ul
            v-if="leftOut.length > 0"
            class="problems"
        >
            <li
                v-for="(entry, droppedIndex) in leftOut"
                :key="droppedIndex"
                class="warning"
            >
                {{ text.leftOut }} <code>{{ entry.text }}</code> — {{ entry.reason }}.
            </li>
        </ul>
        <div
            v-if="tooLongText !== null"
            class="problems"
        >
            <p class="warning">
                {{ tooLongText }}
            </p>
            <ul class="pages">
                <li
                    v-for="page in pagesTooLong"
                    :key="page.nodeId"
                >
                    <button
                        class="link-button"
                        @click="openStoryboard(page.documentId, page.nodeId)"
                    >{{ page.place }}</button>
                </li>
            </ul>
        </div>
        <div class="actions">
            <button
                class="button primary"
                :disabled="!isCssChanged || isCssTooLong"
                @click="saveCss"
            >{{ text.saveCss }}</button>
            <span
                v-if="cssTooLongText !== null"
                class="error"
            >{{ cssTooLongText }}</span>
            <button
                class="button"
                :disabled="!isCssChanged"
                @click="undoCssChanges"
            >{{ text.undoChanges }}</button>
        </div>

        <h2 class="section-title">{{ text.titleCards }}</h2>
        <label class="check">
            <input
                type="checkbox"
                :checked="project.chapterTitleCards"
                @change="showTitleCards(($event.target as HTMLInputElement).checked)"
            >
            {{ text.showTitleCards }}
        </label>
        <p class="muted">
            {{ text.titleCardsHelpStart }} <code>{{ TITLE_CARD_STYLES.chapterTitle.name }}</code>{{ text.titleCardsHelpAnd }}
            <code>{{ TITLE_CARD_STYLES.ending.name }}</code> {{ text.titleCardsHelpEnding }}
            <code>{{ TITLE_CARD_STYLES.example }}</code>{{ text.titleCardsHelpClass }}
            <code>{{ TITLE_CARD_STYLES.chapterTitle.className }}</code>, <code>{{ TITLE_CARD_STYLES.ending.className }}</code>{{ text.titleCardsHelpEnd }}
        </p>

        <h2 class="section-title">{{ text.declaredInChapters }}</h2>
        <p
            v-if="local.length > 0"
            class="muted"
        >{{ text.inChaptersHelp }}</p>
        <p
            v-if="local.length === 0"
            class="muted"
        >{{ text.noneInChapters }}</p>
        <ul
            v-else
            class="entries"
        >
            <li
                v-for="entry in local"
                :key="entry.key"
                class="entry"
            >
                <span class="definition">{{ entry.definition }}</span>
                <span class="muted">{{ entry.place }}</span>
                <span class="entry-actions">
                    <button
                        class="link-button"
                        @click="openStoryboard(entry.documentId, entry.nodeId)"
                    >{{ text.show }}</button>
                    <button
                        v-if="entry.hasUses"
                        class="link-button"
                        @click="openIndex(entry.kind, entry.definedId)"
                    >{{ text.uses }}</button>
                    <button
                        class="link-button"
                        @click="moveHere(entry)"
                    >{{ text.moveToDefinitions }}</button>
                </span>
            </li>
        </ul>

        <h2 class="section-title">{{ text.madeByUse }}</h2>
        <p
            v-if="implicit.length === 0"
            class="muted"
        >{{ text.none }}</p>
        <template v-else>
            <p class="muted">{{ text.implicitHelp }}</p>
            <ul class="entries">
                <li
                    v-for="entry in implicit"
                    :key="entry.key"
                    class="entry"
                >
                    <span class="definition">{{ entry.definition }}</span>
                    <span class="muted">{{ entry.place }}</span>
                    <span class="entry-actions">
                        <button
                            v-if="entry.hasUses"
                            class="link-button"
                            @click="openIndex(entry.kind, entry.definedId)"
                        >{{ text.uses }}</button>
                        <button
                            v-if="entry.firstUse === null"
                            class="link-button"
                            @click="removeUnused(entry)"
                        >{{ common.remove }}</button>
                        <button
                            v-if="entry.canDeclare"
                            class="link-button"
                            @click="declare(entry)"
                        >{{ text.declareHere }}</button>
                    </span>
                </li>
            </ul>
        </template>
    </section>
</template>

<style scoped>
.definitions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.intro {
  margin: 0;
}

.section-title {
  margin-top: 16px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.problems {
  margin: 0;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
  list-style: none;
}

.check {
  display: flex;
  align-items: center;
  gap: 10px;
}

.css {
  font: 14px/1.5 ui-monospace, monospace;
  resize: vertical;
}

.problems .warning {
  margin: 0;
}

.pages {
  margin: 6px 0 0;
  padding-left: 18px;
}

code {
  font-size: 0.9em;
}

.entries {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entry {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--look-surface);
}

.definition {
  font-family: ui-monospace, monospace;
  font-size: 14px;
}

.entry-actions {
  display: flex;
  gap: 12px;
  margin-left: auto;
}
</style>
