<script setup lang="ts">
import { renderedElements, useLocale } from '@cyberdeck/stage'
import { onMounted } from 'vue'
import { storyWords } from '../i18n/storyWords'
import { useEditorNavigation } from './session/editorNavigation'
import { useEditorSurroundings } from './editorSurroundings'
import FoldedSection from './FoldedSection.vue'
import KindFilter from './KindFilter.vue'
import { useProjectModel } from './session/projectModel'
import { useIndexTab } from './useIndexTab'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

const locale = useLocale()
const text = useCyberdeckMessages('index')
const common = useCyberdeckMessages('common')
const nameEntries = renderedElements(HTMLElement)
const { indexScreen } = useEditorSurroundings()
const {
    warnings,
    filter,
    filterKinds,
    kindShown,
    showKind,
    toggleSection,
    sections,
    endingsShown,
    find,
    toggle,
    showAskedName,
    showWhere,
    openPlace,
    setShown,
    setShownEndings,
} = useIndexTab({
    ...useProjectModel(),
    ...useEditorNavigation(),
    locale: () => locale.value,
    messages: () => text.value,
    common: () => common.value,
    words: () => storyWords[locale.value],
    screen: indexScreen(nameEntries.get),
})

onMounted(showAskedName)
</script>

<template>
    <section class="index">
        <p class="muted intro">{{ text.intro }}</p>
        <h2 class="section-title">{{ text.toLookAt }}</h2>
        <p
            v-if="warnings.length === 0"
            class="muted"
        >{{ text.nothingToLookAt }}</p>
        <ul
            v-else
            class="warnings"
        >
            <li
                v-for="warning in warnings"
                :key="warning.key"
                :class="warning.severity"
            >
                <span class="kind">{{ warning.kindLabel }}</span>
                <button
                    v-if="warning.leadsSomewhere"
                    class="link-button name"
                    @click="showWhere(warning.name)"
                >{{ warning.name.name }}</button>
                <span
                    v-else
                    class="name"
                >{{ warning.name.name }}</span>
                <span>{{ warning.text }}</span>
            </li>
        </ul>

        <div class="filters">
            <label class="field filter">
                <span>{{ text.find }}</span>
                <input
                    :value="filter"
                    class="text-input"
                    type="search"
                    autocomplete="off"
                    :placeholder="text.findPlaceholder"
                    @input="find(($event.target as HTMLInputElement).value)"
                >
            </label>
            <KindFilter
                :kinds="filterKinds"
                :shown="kindShown"
                :all-label="text.allKinds"
                :label="text.showOnly"
                @show="showKind"
            />
        </div>

        <label class="field shown-choice endings-shown">
            <span>{{ text.endingsInJournal }}</span>
            <select
                class="text-input"
                :value="endingsShown"
                @change="setShownEndings(($event.target as HTMLSelectElement).value)"
            >
                <option value="never">{{ text.shownNever }}</option>
                <option value="always">{{ text.shownAlways }}</option>
                <option value="afterAnEnding">{{ text.shownAfterAnEnding }}</option>
            </select>
        </label>

        <FoldedSection
            v-for="section in sections"
            :key="section.kind"
            class="names"
            :title="section.title"
            :count="section.names.length"
            :open="section.isOpen"
            @toggle="toggleSection(section.kind, $event)"
        >
            <p
                v-if="section.emptyText !== null"
                class="muted"
            >{{ section.emptyText }}</p>
            <article
                v-for="entry in section.names"
                :id="`name-${entry.key}`"
                :key="entry.key"
                :ref="element => nameEntries.keep(entry.key, element)"
                class="name-entry"
                :class="{ open: entry.isOpen }"
            >
                <button
                    class="name-header"
                    :aria-expanded="entry.isOpen"
                    @click="toggle(entry.name)"
                >
                    <span class="name-title">{{ entry.name.name }}<span
                        v-if="entry.severalText !== null"
                        class="muted"
                    >{{ entry.severalText }}</span><span
                        v-if="entry.matchedText !== null"
                        class="matched"
                    >{{ entry.matchedText }}</span></span>
                    <span class="muted">{{ entry.homeText }}</span>
                    <span class="summary muted">{{ entry.summaryText }}</span>
                </button>
                <div
                    v-if="entry.details !== null"
                    class="name-body"
                >
                    <p
                        v-if="entry.details.values.length > 0"
                        class="values"
                    >
                        <span
                            v-for="value in entry.details.values"
                            :key="value"
                            class="value"
                        >{{ value }}</span>
                    </p>
                    <div
                        v-if="entry.details.marks.length > 0"
                        class="use-group"
                    >
                        <h3 class="use-heading">{{ text.marks }}</h3>
                        <ul class="uses marks">
                            <li
                                v-for="mark in entry.details.marks"
                                :key="mark.letter"
                            >
                                <strong class="mark-letter">{{ mark.letter }}</strong>
                                <span class="muted use-role">{{ mark.text }}</span>
                            </li>
                        </ul>
                    </div>
                    <div
                        v-if="entry.details.isDeclarable"
                        class="shown"
                    >
                        <label class="field shown-choice">
                            <span>{{ text.shownToPlayers }}</span>
                            <select
                                class="text-input"
                                :value="entry.details.shown"
                                :aria-describedby="`shown-help-${entry.key}`"
                                @change="setShown(entry.name.id, ($event.target as HTMLSelectElement).value)"
                            >
                                <option value="never">{{ text.shownNever }}</option>
                                <option value="always">{{ text.shownAlways }}</option>
                                <option
                                    v-if="entry.name.kind === 'counter'"
                                    value="whileNotZero"
                                >{{ text.shownWhileNotZero }}</option>
                                <option value="afterAnEnding">{{ text.shownAfterAnEnding }}</option>
                            </select>
                        </label>
                        <p
                            :id="`shown-help-${entry.key}`"
                            class="muted"
                        >{{ text.shownHelp }}</p>
                    </div>
                    <div
                        v-for="group in entry.details.useGroups"
                        :key="group.group"
                        class="use-group"
                    >
                        <h3 class="use-heading">{{ group.heading }}</h3>
                        <ul class="uses">
                            <li
                                v-for="(place, useIndex) in group.uses"
                                :key="useIndex"
                            >
                                <button
                                    class="link-button"
                                    @click="openPlace(place)"
                                >{{ place.placeText }}</button>
                                <span class="muted use-role">{{ place.roleText }}</span>
                            </li>
                        </ul>
                    </div>
                </div>
            </article>
        </FoldedSection>
    </section>
</template>

<style scoped>
.index {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.warnings {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--look-surface);
  list-style: none;
}

.warnings li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}

.warnings .warning {
  color: var(--look-warning);
}

.warnings .notice {
  color: var(--look-soft);
}

.kind {
  min-width: 70px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--look-muted);
}

.name {
  font-weight: 600;
  color: var(--look-accent);
}

.intro {
  margin: 0;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px 24px;
  margin-top: 12px;
}

.filter {
  flex: 0 1 420px;
}

.use-group + .use-group {
  margin-top: 8px;
}

.use-heading {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--look-muted);
}

.names {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.name-entry {
  border-radius: 8px;
  background: var(--look-surface);
}

.name-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  border-radius: 8px;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.name-header:hover,
.name-header:focus-visible {
  outline: none;
  background: color-mix(in srgb, var(--look-text) 7%, var(--look-ground));
}

.name-title {
  font-weight: 600;
}

.matched {
  font-weight: 400;
  color: var(--look-accent);
}

.summary {
  flex-basis: 100%;
  font-size: 14px;
}

.name-body {
  padding: 0 12px 12px;
}

.shown {
  margin: 0 0 10px;
}

.shown p {
  margin: 4px 0 0;
}

.shown-choice {
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

.values {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 8px;
}

.value {
  padding: 1px 10px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 999px;
  font-size: 13px;
}

.use-role {
  margin-left: 0.4em;
}

.mark-letter {
  font-family: ui-monospace, monospace;
}

.marks {
  margin-bottom: 8px;
}

.uses {
  margin: 0;
  padding-left: 18px;
  font-size: 14px;
}
</style>
