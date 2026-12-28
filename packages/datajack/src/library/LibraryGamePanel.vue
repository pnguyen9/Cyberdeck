<script setup lang="ts">
import type { SaveData } from '@cyberdeck/core'
import { renderedElements, type ErasedData } from '@cyberdeck/stage'
import { useTemplateRef } from 'vue'
import { useDatajackSection } from '../i18n/messages'
import ActionRow from '../components/ActionRow.vue'
import ConfirmationQuestion from '../components/ConfirmationQuestion.vue'
import type { PanelText } from './gamePanelText'
import GameCover from './GameCover.vue'
import GameName from './GameName.vue'
import type { LibraryCard } from './libraryCards'
import type { QuestionAction } from './questionAction'

/**
 * A game's card unfolded: its description, language, chapters and what has been reached, and what can
 * be done with it. `panelText`: its sentences, worded by the library's panel, with what it asks before
 * what cannot be undone, in place of its buttons.
 */
defineProps<{
    card: LibraryCard
    panelText: PanelText
    hasProgress: boolean
    creditsShown: boolean
}>()
const emit = defineEmits<{
    pickLanguage: [code: string]
    play: [resumeFrom: SaveData | null]
    startOver: [overAutosave: boolean]
    show: [view: 'map' | 'gallery']
    ask: [action: QuestionAction]
    cancel: []
    remove: []
    erase: [erased: ErasedData]
    toggleCredits: []
    progressFile: [event: MouseEvent]
    settings: []
}>()

const text = useDatajackSection('library')
/** The buttons that ask a question, by the question. */
const askingButtons = renderedElements(HTMLElement)
const questionAsked = useTemplateRef<InstanceType<typeof ConfirmationQuestion>>('questionAsked')

defineExpose({
    cancelButton: () => questionAsked.value?.cancelButton(),
    askingButton: (action: QuestionAction) => askingButtons.get(action),
})
</script>

<template>
    <GameCover
        :name="card.entry.name"
        :cover-url="card.entry.coverUrl"
    />
    <div class="details">
        <h3>
            <GameName
                :name="card.entry.name"
                :release="card.entry.release"
            />
        </h3>
        <p
            v-if="card.entry.description !== ''"
            class="description"
        >{{ card.entry.description }}</p>
        <label
            v-if="card.languageNames.length > 1"
            class="story-language"
        >
            <span>{{ text.storyLanguage }}</span>
            <select
                :value="card.language"
                @change="emit('pickLanguage', ($event.target as HTMLSelectElement).value)"
            >
                <option
                    v-for="language in card.languageNames"
                    :key="language.code"
                    :lang="language.code"
                    :value="language.code"
                >{{ language.name }}</option>
            </select>
        </label>
        <p class="chapters">{{ panelText.chapters }}</p>

        <ConfirmationQuestion
            v-if="panelText.asked !== null"
            ref="questionAsked"
            :question="panelText.asked.text"
            :cancel-label="text.cancel"
            @cancel="emit('cancel')"
        >
            <button
                v-if="panelText.asked.action === 'remove'"
                class="button danger"
                @click="emit('remove')"
            >{{ text.remove }}</button>
            <template v-else-if="panelText.asked.action === 'erase'">
                <button
                    v-for="choice in panelText.eraseChoices"
                    :key="choice.label"
                    class="button danger"
                    @click="emit('erase', choice.erased)"
                >{{ choice.label }}</button>
            </template>
            <button
                v-else
                class="button primary"
                @click="emit('play', null)"
            >{{ text.startOver }}</button>
        </ConfirmationQuestion>
        <ActionRow v-else>
            <button
                v-if="card.autosave !== null"
                class="button primary"
                @click="emit('play', card.autosave)"
            >{{ text.continue }}</button>
            <button
                :ref="element => askingButtons.keep('restart', element)"
                class="button"
                :class="{ primary: card.autosave === null }"
                @click="emit('startOver', card.autosave !== null)"
            >
                {{ panelText.startLabel }}
            </button>
            <button
                v-if="card.hasMap"
                class="button"
                @click="emit('show', 'map')"
            >{{ text.routes }}</button>
            <button
                v-if="card.entry.illustrationCount > 0"
                class="button"
                @click="emit('show', 'gallery')"
            >{{ text.gallery }}</button>
            <button
                v-if="card.entry.credits !== ''"
                class="link-button"
                @click="emit('toggleCredits')"
            >{{ text.credits }}</button>
            <a
                v-if="hasProgress"
                class="link-button"
                href="#"
                :download="panelText.progressFileName"
                @click="emit('progressFile', $event)"
            >{{ text.progressToFile }}</a>
            <button
                class="link-button"
                @click="emit('settings')"
            >{{ text.settings }}</button>
            <button
                :ref="element => askingButtons.keep('erase', element)"
                class="link-button"
                @click="emit('ask', 'erase')"
            >{{ text.eraseGameData }}</button>
            <button
                :ref="element => askingButtons.keep('remove', element)"
                class="link-button"
                @click="emit('ask', 'remove')"
            >{{ text.remove }}</button>
        </ActionRow>
        <p
            v-if="creditsShown"
            class="credits"
        >{{ card.entry.credits }}</p>
    </div>
</template>

<style scoped>
.details h3 {
  margin: 0;
  font-size: 22px;
}

.description {
  margin: 4px 0 0;
  white-space: pre-line;
  color: var(--look-text-soft);
}

.story-language {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}

.chapters {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--look-muted);
}

.credits {
  margin: 12px 0 0;
  padding: 12px;
  border-radius: 6px;
  background: var(--look-ground);
  font-size: 14px;
  white-space: pre-line;
  color: var(--look-text-soft);
}
</style>
