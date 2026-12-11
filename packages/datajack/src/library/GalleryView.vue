<script setup lang="ts">
import type { PlayableStory, ProgressData } from '@cyberdeck/core'
import { describeInput, StagePicture, useKeyboardLayout, useLocale, useMessages } from '@cyberdeck/stage'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { galleryMessages } from '../i18n/galleryMessages'

/** The illustrations of a game this profile has seen, in any playthrough. The others stay locked. */
/** `showsKeys`: the back button shows its key, as the player's settings ask. */
const props = defineProps<{ story: PlayableStory; progress: ProgressData; showsKeys?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const locale = useLocale()
const keyboardLayout = useKeyboardLayout()
const escapeKey = computed(() => describeInput({ type: 'key', code: 'Escape' }, locale.value, keyboardLayout.value))
const text = useMessages(galleryMessages)

const tiles = computed(() => props.story.project.illustrations.map(illustration => ({
    id: illustration.id,
    name: illustration.name,
    isSeen: props.progress.illustrationIds.includes(illustration.id),
    url: illustration.assetId === null ? null : props.story.assetUrls.get(illustration.assetId) ?? null,
})))
const seenCount = computed(() => tiles.value.filter(tile => tile.isSeen).length)
/** The illustration shown on the whole screen. Escape or a click goes back to the gallery. */
const shown = ref<(typeof tiles.value)[number] | null>(null)

/** The illustration shown takes the focus, and gives it back to its tile when it goes. */
const shownDialog = useTemplateRef<HTMLElement>('shownDialog')
let focusBeforeShown: HTMLElement | null = null

watch(() => shown.value !== null, async isShown => {
    if (isShown) {
        focusBeforeShown = document.activeElement instanceof HTMLElement ? document.activeElement : null
        await nextTick()
        shownDialog.value?.focus()
    } else {
        focusBeforeShown?.focus()
        focusBeforeShown = null
    }
})

function onKeydown(event: KeyboardEvent) {
    if (event.code === 'Escape') {
        if (shown.value === null) {
            emit('close')
        } else {
            shown.value = null
        }
    }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
    <section class="app-screen gallery">
        <header class="gallery-header">
            <h1>{{ story.project.name }} · {{ text.gallery }}</h1>
            <span class="count">{{ text.seenCount(seenCount, tiles.length) }}</span>
            <button
                class="button"
                @click="emit('close')"
            >← {{ text.library }} <kbd v-if="showsKeys">{{ escapeKey }}</kbd></button>
        </header>
        <ul class="tiles">
            <li
                v-for="tile in tiles"
                :key="tile.id"
            >
                <button
                    v-if="tile.isSeen"
                    class="tile"
                    :aria-label="tile.name"
                    @click="shown = tile"
                >
                    <img
                        v-if="tile.url !== null"
                        :src="tile.url"
                        alt=""
                    >
                    <span
                        v-else
                        class="tile-name"
                    >{{ tile.name }}</span>
                </button>
                <div
                    v-else
                    class="tile locked"
                    role="img"
                    :aria-label="text.notSeenYet"
                >?</div>
            </li>
        </ul>
        <div
            v-if="shown !== null"
            ref="shownDialog"
            class="shown"
            role="dialog"
            :aria-label="shown.name"
            tabindex="-1"
            @click="shown = null"
        >
            <StagePicture
                v-if="shown.url !== null"
                class="shown-picture"
                :url="shown.url"
                :alt="shown.name"
            />
            <span
                v-else
                class="tile-name"
            >{{ shown.name }}</span>
        </div>
    </section>
</template>

<style scoped>
.gallery {
  max-width: 1100px;
  padding: 32px 24px;
}

.gallery-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 12px 24px;
  margin-bottom: 24px;
}

h1 {
  margin: 0;
  font-size: 26px;
}

.count {
  flex: 1;
  color: var(--look-soft);
}

kbd {
  margin-left: 6px;
  opacity: 0.6;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tile {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  padding: 0;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-surface);
  font: inherit;
  color: var(--look-text);
  cursor: pointer;
}

.tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tile.locked {
  font-size: 40px;
  color: var(--look-faint);
  cursor: default;
}

.tile-name {
  padding: 12px;
  text-align: center;
}

.shown {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: #000;
  cursor: pointer;
}

/* The whole screen is the dialog: a ring around it would only frame the picture. */
.shown:focus {
  outline: none;
}

.shown-picture {
  max-width: 100%;
  max-height: 100%;
}
</style>
