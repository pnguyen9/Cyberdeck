<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { FoesPlace, PartyCard, PartyPlace } from '../player/partyCards'
import type { RowTargets } from '../player/useCardTargets'
import { useStageMessages } from '../i18n/messages'
import PartyRow from './PartyRow.vue'

/**
 * The party's row of cards, `[party]`, and the foes', `[foes]`, each where its place puts it, the foes' under the
 * party's when both run along the top. At a choice on cards, the row picked on takes clicks on its cards.
 */
defineProps<{
    party: readonly PartyCard[]
    partyPlace: PartyPlace
    foes: readonly PartyCard[]
    foesPlace: FoesPlace
    /** The room the party's row takes along the top, which the foes' row stands under. */
    partyAbove: number
    targets: Readonly<Record<'party' | 'foes', RowTargets>>
    /** The foes present, for screen readers. */
    foesAnnouncement: string
}>()
const emit = defineEmits<{ pick: [key: string] }>()
const messages = useStageMessages()
const partyRow = useTemplateRef<InstanceType<typeof PartyRow>>('partyRow')
const foesRow = useTemplateRef<InstanceType<typeof PartyRow>>('foesRow')

defineExpose({
    /** The party's row, for the effects aimed at its cards and its measure. */
    party: () => partyRow.value,
    /** The foes' row, likewise. */
    foes: () => foesRow.value,
})
</script>

<template>
    <PartyRow
        v-if="party.length > 0"
        ref="partyRow"
        :cards="party"
        :place="partyPlace"
        :target-keys="targets.party.keys"
        :highlighted-key="targets.party.highlightedKey"
        :targets-label="messages.player.targetCards"
        @pick="emit('pick', $event)"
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
        :targets-label="messages.player.targetCards"
        :announcement="foesAnnouncement"
        @pick="emit('pick', $event)"
    />
</template>
