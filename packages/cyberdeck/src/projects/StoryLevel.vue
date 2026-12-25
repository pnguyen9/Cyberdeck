<script setup lang="ts">
import { StyledMessage, code, renderedElements, styledMessage, useLocale } from '@cyberdeck/stage'
import { computed, onMounted, useTemplateRef } from 'vue'
import { storyWords } from '../i18n/storyWords'
import { useShortcuts } from '../shortcuts/shortcutStore'
import { useEditorSettings } from '../settings/editorSettings'
import { useDocumentStarter } from './session/documentStarter'
import { useEditorPreview } from './session/editorPreview'
import { useEditorSurroundings } from './editorSurroundings'
import { useProjectModel } from './session/projectModel'
import { usePreparedDownload } from './session/preparedDownload'
import { PLAY_TAG, storyCardId, useStoryLevel } from './storyboard/useStoryLevel'
import SidePanel from './SidePanel.vue'
import SidePanelHandle from './SidePanelHandle.vue'
import { useCyberdeckMessages, useProblemWording } from '../i18n/useCyberdeckMessages'

/**
 * The story as the storyboard's first level:
 * - each chapter is a card, in playing order;
 * - chapters following one another under one condition are gathered in a route, the condition
 *   written once;
 * - scenes stand apart, as what chapters call.
 *
 * Enter opens a chapter, and chapters move as cards do.
 */
defineProps<{
    /** In a narrow window, whether the panel is over the cards. */
    isPanelShown: boolean
}>()
const emit = defineEmits<{ open: [documentId: string]; import: []; showPanel: []; togglePanel: [] }>()
const locale = useLocale()
const text = useCyberdeckMessages('storyLevel')
/** The sentence around the button opening the Import tab: the button's words stand in its value. */
const noChapters = computed(() => styledMessage(text.value.noChapters, { importText: code(text.value.importText) }))
const scenesIntro = computed(() => styledMessage(text.value.scenesIntro, { tag: code(PLAY_TAG) }))
const common = useCyberdeckMessages('common')
const { shortcuts, keysOf } = useShortcuts()
const storyKeys = computed(() => text.value.storyKeys({
    open: keysOf('edit'),
    move: keysOf('moveSelectionForward'),
    cut: keysOf('cut'),
    paste: keysOf('paste'),
    add: keysOf('addPage'),
}))
const { textboxLayout, downloadLinks, storyLevelScreen } = useEditorSurroundings()
const { settings } = useEditorSettings()

const board = useTemplateRef<HTMLElement>('board')
const cards = renderedElements(HTMLElement)
const model = useProjectModel()
const { chapters } = model
const storyLevel = useStoryLevel({
    ...model,
    ...useEditorPreview(),
    ...useDocumentStarter(),
    locale: () => locale.value,
    messages: () => text.value,
    common: () => common.value,
    words: () => storyWords[locale.value],
    describeProblem: useProblemWording(),
    keysOf,
    shortcuts: () => shortcuts.value,
    layout: textboxLayout,
    paragraphsAsWritten: () => settings.value.paragraphsAsWritten,
    textDownload: usePreparedDownload(downloadLinks),
    openDocument: documentId => emit('open', documentId),
    showPanel: () => emit('showPanel'),
    screen: storyLevelScreen({ board: () => board.value, card: documentId => cards.get(documentId) }),
})
const {
    routes,
    sceneCards,
    focusedId,
    focused,
    isScene,
    renameLabel,
    applyToRouteLabel,
    activeDescendant,
    cutId,
    renaming,
    removingId,
    focusedTitle,
    focusedSummary,
    renameProblem,
    movedNote,
    playersWarning,
    removeQuestion,
    focusedText,
    conditionDraft,
    conditionProblems,
} = storyLevel

defineExpose({ focus: () => board.value?.focus() })
onMounted(() => board.value?.focus())

function onKeydown(event: KeyboardEvent) {
    if (event.target !== board.value) {
        return
    }

    if (storyLevel.pressKey(event)) {
        event.preventDefault()
    }
}
</script>

<template>
    <div class="story-level">
        <div
            ref="board"
            class="story-board"
            tabindex="0"
            role="listbox"
            :aria-label="text.story"
            :aria-activedescendant="activeDescendant"
            @keydown="onKeydown"
        >
            <p class="muted keys">{{ storyKeys }}</p>
            <p
                v-if="chapters.length === 0"
                class="muted"
            >
                <template
                    v-for="(run, runIndex) in noChapters.runs"
                    :key="runIndex"
                >{{ run.before }}<button
                    class="link-button"
                    @click="emit('import')"
                >{{ run.value }}</button></template>{{ noChapters.after }}
                {{ text.orStartWithout }} <button
                    class="link-button"
                    @click="storyLevel.addChapterAfterFocus"
                >{{ text.newChapter }}</button>.
            </p>
            <div class="routes">
                <section
                    v-for="(route, routeIndex) in routes"
                    :key="route.cards[0]?.chapter.id ?? routeIndex"
                    class="route"
                    :class="{ conditional: route.key !== null }"
                >
                    <p
                        v-if="route.condition !== null"
                        class="route-heading"
                    >{{ text.playedOnlyIf({ condition: route.condition }) }}</p>
                    <div class="cards">
                        <button
                            v-for="card in route.cards"
                            :id="storyCardId(card.chapter.id)"
                            :key="card.chapter.id"
                            :ref="element => cards.keep(card.chapter.id, element)"
                            class="card chapter"
                            :class="{ focused: focusedId === card.chapter.id, cut: cutId === card.chapter.id, hollow: card.chapter.hollow === true }"
                            role="option"
                            tabindex="-1"
                            :aria-selected="focusedId === card.chapter.id"
                            @click="storyLevel.pick(card.chapter.id)"
                            @dblclick="emit('open', card.chapter.id)"
                        >
                            <span class="number">{{ card.number }}</span>
                            <span class="title">{{ card.title }}</span>
                            <span class="muted">{{ card.note }}</span>
                        </button>
                    </div>
                </section>
            </div>
            <template v-if="sceneCards.length > 0">
                <h3 class="scenes-heading">{{ text.scenes }}</h3>
                <p class="muted"><StyledMessage v-bind="scenesIntro" /></p>
                <div class="cards">
                    <button
                        v-for="card in sceneCards"
                        :id="storyCardId(card.scene.id)"
                        :key="card.scene.id"
                        :ref="element => cards.keep(card.scene.id, element)"
                        class="card chapter scene"
                        :class="{ focused: focusedId === card.scene.id, hollow: card.scene.hollow === true }"
                        role="option"
                        tabindex="-1"
                        :aria-selected="focusedId === card.scene.id"
                        @click="storyLevel.pick(card.scene.id)"
                        @dblclick="emit('open', card.scene.id)"
                    >
                        <span class="number">▷</span>
                        <span class="title">{{ card.scene.title }}</span>
                        <span class="muted">{{ card.note }}</span>
                    </button>
                </div>
            </template>
            <div class="add-actions">
                <button
                    class="button small"
                    @click="storyLevel.addChapterAfterFocus"
                >{{ text.newChapter }} <kbd>{{ keysOf('addPage') }}</kbd></button>
                <button
                    class="button small"
                    @click="storyLevel.addScene"
                >{{ text.newScene }}</button>
            </div>
        </div>

        <SidePanelHandle
            v-if="focused !== null"
            :shown="isPanelShown"
            :keys="keysOf('togglePanel')"
            @toggle="emit('togglePanel')"
        />
        <SidePanel
            v-if="focused !== null"
            class="inspector"
            :shown="isPanelShown"
        >
            <form
                v-if="renaming?.id === focused.id"
                class="rename"
                @submit.prevent="storyLevel.confirmRename"
            >
                <input
                    v-model="renaming.title"
                    class="text-input"
                    :aria-label="renameLabel"
                    autocomplete="off"
                >
                <button
                    class="button primary small"
                    type="submit"
                    :disabled="renameProblem !== null"
                >{{ common.rename }}</button>
                <button
                    class="button small"
                    type="button"
                    @click="storyLevel.cancelRenaming"
                >{{ common.cancel }}</button>
                <span
                    v-if="renameProblem !== null"
                    class="error"
                >{{ renameProblem }}</span>
            </form>
            <h3 v-else>{{ focusedTitle }}</h3>
            <p class="muted">{{ focusedSummary }}</p>

            <div
                v-if="removingId === focused.id"
                class="confirmation"
            >
                <p>{{ removeQuestion }}</p>
                <p
                    v-if="playersWarning !== null"
                    class="warning"
                >{{ playersWarning }}</p>
                <p
                    v-if="movedNote !== null"
                    class="muted"
                >{{ movedNote }}</p>
                <div class="actions">
                    <button
                        class="button danger small"
                        @click="storyLevel.confirmRemove"
                    >{{ common.remove }}</button>
                    <button
                        class="button small"
                        @click="storyLevel.cancelRemove"
                    >{{ common.cancel }}</button>
                </div>
            </div>
            <div
                v-else
                class="actions"
            >
                <button
                    class="button small primary"
                    @click="storyLevel.openFocused"
                >{{ text.open }} <kbd>{{ keysOf('edit') }}</kbd></button>
                <button
                    v-if="!isScene"
                    class="button small"
                    @click="storyLevel.previewFocused"
                >{{ text.previewFromHere }}</button>
                <button
                    class="button small"
                    @click="storyLevel.exportText"
                >{{ text.exportAsText }}</button>
                <button
                    class="button small"
                    @click="storyLevel.startRenaming"
                >{{ common.rename }}</button>
                <button
                    class="button small"
                    @click="storyLevel.askRemove"
                >{{ common.remove }} <kbd>{{ keysOf('remove') }}</kbd></button>
            </div>
            <p
                v-if="focusedText !== null"
                class="text-download"
            >
                <a
                    class="download"
                    :href="focusedText.url"
                    :download="focusedText.fileName"
                >{{ focusedText.label }}</a>
                <span class="muted"> {{ focusedText.help }}</span>
            </p>

            <form
                v-if="!isScene"
                class="condition"
                @submit.prevent="storyLevel.applyToChapter"
            >
                <label class="field">
                    <span>{{ text.conditionLabel }}</span>
                    <input
                        v-model="conditionDraft"
                        class="text-input"
                        autocomplete="off"
                        :placeholder="text.conditionPlaceholder"
                    >
                </label>
                <p class="muted">{{ text.conditionHelp }}</p>
                <ul
                    v-if="conditionProblems.length > 0"
                    class="problems"
                >
                    <li
                        v-for="(problem, problemIndex) in conditionProblems"
                        :key="problemIndex"
                        class="error"
                    >{{ problem }}</li>
                </ul>
                <div class="actions">
                    <button
                        class="button small"
                        type="submit"
                        :disabled="conditionProblems.length > 0"
                    >{{ text.applyToChapter }}</button>
                    <button
                        v-if="applyToRouteLabel !== null"
                        class="button small"
                        type="button"
                        :disabled="conditionProblems.length > 0"
                        @click="storyLevel.applyToRoute"
                    >
                        {{ applyToRouteLabel }}
                    </button>
                </div>
            </form>
        </SidePanel>
    </div>
</template>

<style scoped>
.story-level {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

@media (min-width: 1000px) {
  .story-level {
    grid-template-columns: minmax(0, 1fr) 360px;
  }
}

.story-board {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  outline: none;
}

.story-board:focus-visible {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--look-accent) 40%, transparent);
}

.keys {
  margin: 0;
  font-size: 13px;
}

.routes {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
}

.route {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.route.conditional {
  padding: 8px 10px 10px;
  border: 1px solid color-mix(in srgb, var(--look-violet) 40%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--look-violet) 5%, transparent);
}

.route-heading {
  margin: 0;
  font-size: 13px;
  color: var(--look-violet);
}

.cards {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 180px;
  min-height: 90px;
  padding: 10px 12px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-surface);
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.card.focused {
  border-color: var(--look-accent);
  box-shadow: 0 0 0 1px var(--look-accent);
}

/* A chapter not written in the language shown: there, but hollow. */
.card.hollow {
  border-style: dotted;
  background: none;
}

.card.hollow .title {
  font-style: italic;
  color: var(--look-soft);
}

.card.cut {
  opacity: 0.5;
  border-style: dashed;
}

.card .number {
  font-size: 12px;
  color: var(--look-muted);
}

.card .title {
  font-weight: 600;
}

.scenes-heading {
  margin: 12px 0 0;
}

.add-actions,
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.inspector {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.inspector h3 {
  margin: 0;
}

.inspector p {
  margin: 0;
}

.condition {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
}

.problems {
  margin: 0;
  padding-left: 18px;
}

.rename {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
