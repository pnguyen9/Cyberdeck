<script setup lang="ts">
import type { HeldChange, PlayableStory, PlayerSnapshot } from '@cyberdeck/core'
import { useTemplateRef } from 'vue'
import { useMessages } from '../i18n/locale'
import { playerMessages } from '../i18n/playerMessages'
import { keepScrollingKeys, useDialogFocus } from '../app/useDialogFocus'
import { useStatePanel } from '../player/useStatePanel'

/**
 * What the story holds on the page shown, for an author testing it: each decision's values, each
 * counter's number, the names given, what the profile remembers and the endings it has seen. Beside
 * the stage, never over the text.
 */
const props = defineProps<{
    story: PlayableStory
    snapshot: PlayerSnapshot
    memoryIds: readonly string[]
    endingIds: readonly string[]
    editable?: boolean
}>()
const emit = defineEmits<{ close: []; change: [change: HeldChange] }>()
const text = useMessages(playerMessages)
const {
    decisionRows,
    counterRows,
    nameRows,
    memoryEntries,
    endingEntries,
    memoriesHeld,
    endingsSeen,
    changeCounter,
    chooseValue,
    toggleValue,
} = useStatePanel({
    story: () => props.story,
    snapshot: () => props.snapshot,
    memoryIds: () => props.memoryIds,
    endingIds: () => props.endingIds,
    change: change => emit('change', change),
    messages: () => text.value,
})

const panel = useTemplateRef<HTMLElement>('panel')

useDialogFocus(() => panel.value)

/**
 * The story goes on beside the panel, and its keys work while the panel has the focus. Escape closes
 * the panel. The keys that scroll it or change one of its fields stay the panel's.
 */
function onKeydown(event: KeyboardEvent) {
    if (event.code === 'Escape') {
        event.stopPropagation()
        event.preventDefault()
        emit('close')
    } else if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
        event.stopPropagation()
    } else {
        keepScrollingKeys(event)
    }
}
</script>

<template>
    <aside
        ref="panel"
        class="state-panel panel-focus"
        :aria-label="text.state"
        tabindex="-1"
        @click.stop
        @wheel.stop
        @keydown="onKeydown"
    >
        <header class="state-header">
            <h2>{{ text.state }}</h2>
            <button
                class="close"
                :aria-label="text.close"
                @click="emit('close')"
            >×</button>
        </header>
        <p
            v-if="editable"
            class="hint"
        >{{ text.stateEditable }}</p>
        <section v-if="decisionRows.length > 0">
            <h3>{{ text.stateDecisions }}</h3>
            <dl>
                <template
                    v-for="row in decisionRows"
                    :key="row.decision.id"
                >
                    <dt>{{ row.decision.name }}</dt>
                    <dd v-if="editable">
                        <span
                            v-if="row.decision.multiple"
                            class="choices"
                        >
                            <label
                                v-for="value in row.decision.values"
                                :key="value.id"
                            >
                                <input
                                    type="checkbox"
                                    :checked="row.valueIds.includes(value.id)"
                                    @change="toggleValue(row, value.id, ($event.target as HTMLInputElement).checked)"
                                >
                                {{ value.name }}
                            </label>
                        </span>
                        <select
                            v-else
                            class="field"
                            :aria-label="row.decision.name"
                            :value="row.chosenValueId"
                            @change="chooseValue(row.decision, ($event.target as HTMLSelectElement).value)"
                        >
                            <option value="">{{ text.stateNone }}</option>
                            <option
                                v-for="value in row.decision.values"
                                :key="value.id"
                                :value="value.id"
                            >{{ value.name }}</option>
                        </select>
                    </dd>
                    <dd
                        v-else
                        :class="{ none: row.isNone }"
                    >{{ row.shown }}</dd>
                </template>
            </dl>
        </section>
        <section v-if="counterRows.length > 0">
            <h3>{{ text.stateCounters }}</h3>
            <dl>
                <template
                    v-for="row in counterRows"
                    :key="row.counter.id"
                >
                    <dt>{{ row.counter.name }}</dt>
                    <dd v-if="editable && row.isTyped">
                        <input
                            class="field"
                            :class="{ refused: row.isRefused }"
                            :value="row.shown"
                            :aria-label="row.counter.name"
                            inputmode="decimal"
                            @change="changeCounter(row.counter, ($event.target as HTMLInputElement).value)"
                        >
                    </dd>
                    <dd v-else>{{ row.shown }}</dd>
                </template>
            </dl>
        </section>
        <section v-if="nameRows.length > 0">
            <h3>{{ text.stateNames }}</h3>
            <dl>
                <template
                    v-for="row in nameRows"
                    :key="row.asked.id"
                >
                    <dt>{{ row.asked.name }}</dt>
                    <dd v-if="editable">
                        <input
                            class="field"
                            :value="row.given"
                            :placeholder="row.asked.defaultName"
                            :aria-label="row.asked.name"
                            @change="emit('change', { type: 'name', askedNameId: row.asked.id, name: ($event.target as HTMLInputElement).value })"
                        >
                    </dd>
                    <dd
                        v-else
                        :class="{ none: row.isNone }"
                    >{{ row.shown }}</dd>
                </template>
            </dl>
        </section>
        <section v-if="editable">
            <template v-if="memoryEntries.length > 0">
                <h3>{{ text.stateRemembered }}</h3>
                <label
                    v-for="entry in memoryEntries"
                    :key="entry.id"
                    class="check"
                >
                    <input
                        type="checkbox"
                        :checked="entry.isHeld"
                        @change="emit('change', { type: 'memory', memoryId: entry.id, isHeld: ($event.target as HTMLInputElement).checked })"
                    >
                    {{ entry.name }}
                </label>
            </template>
            <template v-if="endingEntries.length > 0">
                <h3>{{ text.stateEndingsSeen }}</h3>
                <label
                    v-for="entry in endingEntries"
                    :key="entry.id"
                    class="check"
                >
                    <input
                        type="checkbox"
                        :checked="entry.isHeld"
                        @change="emit('change', { type: 'ending', endingId: entry.id, isHeld: ($event.target as HTMLInputElement).checked })"
                    >
                    {{ entry.name }}
                </label>
            </template>
        </section>
        <section v-else>
            <h3>{{ text.stateRemembered }}</h3>
            <p :class="{ none: memoriesHeld.isNone }">{{ memoriesHeld.shown }}</p>
            <h3>{{ text.stateEndingsSeen }}</h3>
            <p :class="{ none: endingsSeen.isNone }">{{ endingsSeen.shown }}</p>
        </section>
    </aside>
</template>

<style scoped>
.state-panel {
  position: absolute;
  top: 24px;
  right: 24px;
  bottom: 360px;
  width: 400px;
  overflow-y: auto;
  padding: 20px 26px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 12px;
  background: rgb(5 7 12 / 0.92);
  font: 22px/1.35 system-ui, sans-serif;
  color: #e6e9ef;
  cursor: default;
}

.state-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

h2 {
  margin: 0;
  font: 600 28px/1.2 system-ui, sans-serif;
  color: #9eeaff;
}

h3 {
  margin: 18px 0 6px;
  font: 600 18px/1.2 system-ui, sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #a3acbb;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 16px;
  margin: 0;
}

dt {
  font-weight: 600;
}

dd,
p {
  margin: 0;
}

.none {
  color: #6b7383;
}

.hint {
  margin-top: 8px;
  font-size: 16px;
  color: #a3acbb;
}

.field {
  width: 100%;
  box-sizing: border-box;
  padding: 2px 8px;
  border: 1px solid rgb(120 220 255 / 0.35);
  border-radius: 6px;
  background: #0b0d12;
  font: inherit;
  color: inherit;
}

.field.refused {
  border-color: #ff8a7a;
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
}

.check {
  display: block;
}

.check input,
.choices input {
  width: 20px;
  height: 20px;
  vertical-align: -3px;
}

.close {
  border: 0;
  background: none;
  font-size: 30px;
  color: #9eeaff;
  cursor: pointer;
}
</style>
