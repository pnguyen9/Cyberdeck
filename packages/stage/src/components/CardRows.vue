<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { besideColumns, type FoesPlace, type PartyCard, type PartyPlace } from '../player/partyCards'
import type { RowTargets } from '../player/useCardTargets'
import type { StageAnimation } from '../player/stageEffects'
import PartyRow from './PartyRow.vue'

/**
 * The party's row of cards, `[party]`, and the foes', `[foes]`, each where its place puts it, the foes' under the
 * party's when both run along the top; beside a framed view, the party's cards in a column on either side of it. At a
 * choice on cards, the row picked on takes clicks on its cards.
 */
const props = defineProps<{
    party: readonly PartyCard[]
    partyPlace: PartyPlace
    foes: readonly PartyCard[]
    foesPlace: FoesPlace
    /** The room the party's row takes along the top, which the foes' row stands under. */
    partyAbove: number
    targets: Readonly<Record<'party' | 'foes', RowTargets>>
    /** The foes present, for screen readers. */
    foesAnnouncement: string
    /** The label of a row picked on, for screen readers, in the story's language as the choice's options are. */
    targetsLabel: string
}>()
/**
 * `focus` and `blur`: a card offered took or lost the keyboard focus, `blur` saying whether to another element. `point`:
 * the pointer came over a card offered, by its key, or left it (null). `enlarge`: a card no choice offers was clicked.
 */
const emit = defineEmits<{
    pick: [key: string]
    point: [key: string | null]
    focus: []
    blur: [isToElement: boolean]
    enlarge: [key: string, event: MouseEvent]
}>()
const partyRow = useTemplateRef<InstanceType<typeof PartyRow>>('partyRow')
const leftColumn = useTemplateRef<InstanceType<typeof PartyRow>>('leftColumn')
const rightColumn = useTemplateRef<InstanceType<typeof PartyRow>>('rightColumn')
const foesRow = useTemplateRef<InstanceType<typeof PartyRow>>('foesRow')
const columns = computed(() => besideColumns(props.party))

/** The party's cards wherever they stand: a row, which the layout measures, or the columns beside a framed view. */
const partyCards = {
    animate(key: string, animation: StageAnimation) {
        for (const row of [partyRow.value, leftColumn.value, rightColumn.value]) {
            row?.animate(key, animation)
        }
    },
    element: () => partyRow.value?.element(),
    focusCard(key: string) {
        for (const row of [partyRow.value, leftColumn.value, rightColumn.value]) {
            row?.focusCard(key)
        }
    },
    cardBox: (key: string) => [partyRow.value, leftColumn.value, rightColumn.value].map(row => row?.cardBox(key) ?? null).find(box => box !== null) ?? null,
}

defineExpose({
    /** The party's cards, for the effects aimed at them and the row's measure. */
    party: () => partyCards,
    /** The party's columns beside a framed view, left then right, for their measure. */
    partyColumns: () => [leftColumn.value?.element(), rightColumn.value?.element()],
    /** The foes' row, likewise. */
    foes: () => foesRow.value,
})
</script>

<template>
    <template v-if="party.length > 0 && partyPlace === 'beside'">
        <PartyRow
            ref="leftColumn"
            :cards="columns.left"
            place="beside"
            side="left"
            :target-keys="targets.party.keys"
            :highlighted-key="targets.party.highlightedKey"
            :is-highlight-shown="targets.party.isHighlightShown"
            :targets-label="targetsLabel"
            @pick="emit('pick', $event)"
            @point="emit('point', $event)"
            @focus="emit('focus')"
            @blur="emit('blur', $event)"
            @enlarge="(key, event) => emit('enlarge', key, event)"
        />
        <PartyRow
            ref="rightColumn"
            :cards="columns.right"
            place="beside"
            side="right"
            :target-keys="targets.party.keys"
            :highlighted-key="targets.party.highlightedKey"
            :is-highlight-shown="targets.party.isHighlightShown"
            :targets-label="targetsLabel"
            @pick="emit('pick', $event)"
            @point="emit('point', $event)"
            @focus="emit('focus')"
            @blur="emit('blur', $event)"
            @enlarge="(key, event) => emit('enlarge', key, event)"
        />
    </template>
    <PartyRow
        v-else-if="party.length > 0"
        ref="partyRow"
        :cards="party"
        :place="partyPlace"
        :target-keys="targets.party.keys"
        :highlighted-key="targets.party.highlightedKey"
        :is-highlight-shown="targets.party.isHighlightShown"
        :targets-label="targetsLabel"
        @pick="emit('pick', $event)"
        @point="emit('point', $event)"
        @focus="emit('focus')"
        @blur="emit('blur', $event)"
        @enlarge="(key, event) => emit('enlarge', key, event)"
    />
    <PartyRow
        v-if="foes.length > 0"
        ref="foesRow"
        class="foes"
        :cards="foes"
        :place="foesPlace"
        :above="partyAbove"
        :target-keys="targets.foes.keys"
        :highlighted-key="targets.foes.highlightedKey"
        :is-highlight-shown="targets.foes.isHighlightShown"
        :targets-label="targetsLabel"
        :announcement="foesAnnouncement"
        @pick="emit('pick', $event)"
        @point="emit('point', $event)"
        @focus="emit('focus')"
        @blur="emit('blur', $event)"
        @enlarge="(key, event) => emit('enlarge', key, event)"
    />
</template>
