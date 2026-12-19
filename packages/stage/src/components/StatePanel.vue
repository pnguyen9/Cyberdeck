<script setup lang="ts">
import { WALK_FACINGS, type HeldChange, type PlayableStory, type PlayerSnapshot, type WalkFacing } from '@cyberdeck/core'
import { useTemplateRef } from 'vue'
import { useDialogFocus } from '../app/useDialogFocus'
import { applyKeyUse } from '../input/keyUse'
import { useStatePanel } from '../player/useStatePanel'
import { useLocale } from '../i18n/locale'
import { listText } from '../i18n/listText'
import { useStageMessages } from '../i18n/messages'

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
const messages = useStageMessages()
const locale = useLocale()
const {
    decisionRows,
    counterRows,
    nameRows,
    memoryEntries,
    endingEntries,
    walkRow,
    memoriesHeld,
    endingsSeen,
    changeCounter,
    chooseValue,
    toggleValue,
    changeName,
    toggleMemory,
    toggleEnding,
    placeParty,
    turnParty,
    pressKey,
} = useStatePanel({
    story: () => props.story,
    snapshot: () => props.snapshot,
    memoryIds: () => props.memoryIds,
    endingIds: () => props.endingIds,
    change: change => emit('change', change),
    close: () => emit('close'),
    messages: () => messages.value.player,
    list: names => listText(names, locale.value),
})

const panel = useTemplateRef<HTMLElement>('panel')

useDialogFocus(() => panel.value)

function onKeydown(event: KeyboardEvent) {
    const isInField = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement

    applyKeyUse(event, pressKey({ code: event.code, isInField }))
}
</script>

<template>
    <aside
        ref="panel"
        class="state-panel panel-focus"
        :aria-label="messages.player.state"
        tabindex="-1"
        @click.stop
        @wheel.stop
        @keydown="onKeydown"
    >
        <header class="state-header">
            <h2>{{ messages.player.state }}</h2>
            <button
                class="close"
                :aria-label="messages.player.close"
                @click="emit('close')"
            >×</button>
        </header>
        <p
            v-if="editable"
            class="hint"
        >{{ messages.player.stateEditable }}</p>
        <section v-if="decisionRows.length > 0">
            <h3>{{ messages.player.stateDecisions }}</h3>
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
                            <option value="">{{ messages.player.stateNone }}</option>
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
            <h3>{{ messages.player.stateCounters }}</h3>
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
            <h3>{{ messages.player.stateNames }}</h3>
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
                            @change="changeName(row.asked, ($event.target as HTMLInputElement).value)"
                        >
                    </dd>
                    <dd
                        v-else
                        :class="{ none: row.isNone }"
                    >{{ row.shown }}</dd>
                </template>
            </dl>
        </section>
        <section v-if="walkRow !== null">
            <h3>{{ messages.player.stateWalk({ dungeon: walkRow.dungeonName }) }}</h3>
            <dl>
                <dt>{{ messages.player.stateSquare }}</dt>
                <dd v-if="editable">
                    <input
                        class="field party-square"
                        :class="{ refused: walkRow.isRefused }"
                        :value="walkRow.square"
                        :aria-label="messages.player.stateSquare"
                        @change="placeParty(($event.target as HTMLInputElement).value)"
                    >
                </dd>
                <dd v-else>{{ walkRow.square }}</dd>
                <dt>{{ messages.player.stateFacing }}</dt>
                <dd v-if="editable">
                    <select
                        class="field party-facing"
                        :aria-label="messages.player.stateFacing"
                        :value="walkRow.facing"
                        @change="turnParty(($event.target as HTMLSelectElement).value as WalkFacing)"
                    >
                        <option
                            v-for="facing in WALK_FACINGS"
                            :key="facing"
                            :value="facing"
                        >{{ messages.player.stateFacings({ facing }) }}</option>
                    </select>
                </dd>
                <dd v-else>{{ messages.player.stateFacings({ facing: walkRow.facing }) }}</dd>
            </dl>
        </section>
        <section v-if="editable">
            <template v-if="memoryEntries.length > 0">
                <h3>{{ messages.player.stateRemembered }}</h3>
                <label
                    v-for="entry in memoryEntries"
                    :key="entry.id"
                    class="check"
                >
                    <input
                        type="checkbox"
                        :checked="entry.isHeld"
                        @change="toggleMemory(entry.id, ($event.target as HTMLInputElement).checked)"
                    >
                    {{ entry.name }}
                </label>
            </template>
            <template v-if="endingEntries.length > 0">
                <h3>{{ messages.player.stateEndingsSeen }}</h3>
                <label
                    v-for="entry in endingEntries"
                    :key="entry.id"
                    class="check"
                >
                    <input
                        type="checkbox"
                        :checked="entry.isHeld"
                        @change="toggleEnding(entry.id, ($event.target as HTMLInputElement).checked)"
                    >
                    {{ entry.name }}
                </label>
            </template>
        </section>
        <section v-else>
            <h3>{{ messages.player.stateRemembered }}</h3>
            <p :class="{ none: memoriesHeld.isNone }">{{ memoriesHeld.shown }}</p>
            <h3>{{ messages.player.stateEndingsSeen }}</h3>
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
