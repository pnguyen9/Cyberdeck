<script setup lang="ts">
import type { StoredPage } from '@cyberdeck/core'
import type { StyledPart } from '../shared/textRuns'
import type { PlayerSettings } from '../settings/playerSettings'
import TextBox from './TextBox.vue'

/**
 * The text box as the story stands: the page being read; the page before a code asked, kept whole while the player
 * types the answer, or the one asking a choice picked on cards; or a grid's caption, kept while the grid waits. Each
 * without the mark to go on but the page read.
 * Nothing while none shows.
 */
defineProps<{
    page: StoredPage | null
    keptPage: StoredPage | null
    gridCaption: string | null
    speaker: string | null
    visibleLength: number
    isComplete: boolean
    styles: readonly StyledPart[]
    speakerX: number | null
    stageWidth: number
    boxWidth: number
    settings: Pick<PlayerSettings, 'namePlateMotion' | 'namePlatePlace'>
    boxClasses: readonly string[]
    boxFrame: string | null
    plateClasses: readonly string[]
    plateFrame: string | null
    plateColor: string | null
    /** The place heading the box. */
    heading: string | null
}>()
</script>

<template>
    <TextBox
        v-if="page !== null"
        :speaker="speaker"
        :text="page.text"
        :visible-length="visibleLength"
        :is-complete="isComplete"
        :styles="styles"
        :speaker-x="speakerX"
        :stage-width="stageWidth"
        :box-width="boxWidth"
        :plate-motion="settings.namePlateMotion"
        :plate-place="settings.namePlatePlace"
        :box-classes="boxClasses"
        :box-frame="boxFrame"
        :heading="heading"
        :plate-classes="plateClasses"
        :plate-frame="plateFrame"
        :plate-color="plateColor"
    />
    <TextBox
        v-else-if="keptPage !== null"
        :speaker="speaker"
        :text="keptPage.text"
        :visible-length="keptPage.text.length"
        :is-complete="false"
        :styles="styles"
        :speaker-x="speakerX"
        :stage-width="stageWidth"
        :box-width="boxWidth"
        :plate-motion="settings.namePlateMotion"
        :plate-place="settings.namePlatePlace"
        :box-classes="boxClasses"
        :box-frame="boxFrame"
        :heading="heading"
        :plate-classes="plateClasses"
        :plate-frame="plateFrame"
        :plate-color="plateColor"
    />
    <TextBox
        v-else-if="gridCaption !== null"
        :speaker="null"
        :text="gridCaption"
        :visible-length="gridCaption.length"
        :is-complete="false"
        :stage-width="stageWidth"
        :box-width="boxWidth"
        :plate-motion="settings.namePlateMotion"
        :plate-place="settings.namePlatePlace"
        :box-classes="boxClasses"
        :box-frame="boxFrame"
        :heading="heading"
    />
</template>
