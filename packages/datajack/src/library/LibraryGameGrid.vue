<script setup lang="ts">
import { renderedElements } from '@cyberdeck/stage'
import { computed, useTemplateRef } from 'vue'
import { useDatajackMessages } from '../i18n/messages'
import GameCover from './GameCover.vue'
import GameName from './GameName.vue'
import type { LibraryCard } from './libraryCards'
import SectionTitle from './SectionTitle.vue'

/**
 * The games of the library as square cards, the open one unfolded in a panel across the grid, right
 * after its card. `selectedIndex`: the card Tab stops at.
 */
defineProps<{
    cards: readonly LibraryCard[]
    openIndex: number
    selectedIndex: number
}>()
const emit = defineEmits<{
    toggle: [gameId: string]
    select: [gameId: string]
    move: [event: KeyboardEvent, index: number]
    /** Escape pressed in the open panel. */
    fold: []
}>()

defineSlots<{ panel: (props: { card: LibraryCard }) => unknown }>()

const messages = useDatajackMessages()
const text = computed(() => messages.value.library)
const list = useTemplateRef<HTMLElement>('list')
const cardButtons = renderedElements(HTMLElement)

defineExpose({
    list: () => list.value,
    cardButton: (gameId: string) => cardButtons.get(gameId),
})
</script>

<template>
    <SectionTitle id="games-title">{{ text.yourGames }}</SectionTitle>
    <p
        id="games-keys"
        hidden
    >{{ text.gameKeys }}</p>
    <!-- One stop for Tab: the selected card takes it, the arrows move between cards. -->
    <ul
        ref="list"
        class="games"
        aria-labelledby="games-title"
    >
        <template
            v-for="(card, index) in cards"
            :key="card.entry.id"
        >
            <li class="game-tile">
                <button
                    :ref="element => cardButtons.keep(card.entry.id, element)"
                    class="game-card"
                    :class="{ open: index === openIndex }"
                    :tabindex="index === selectedIndex ? 0 : -1"
                    :aria-expanded="index === openIndex"
                    :aria-controls="index === openIndex ? 'game-panel' : undefined"
                    aria-describedby="games-keys"
                    @click="emit('toggle', card.entry.id)"
                    @focus="emit('select', card.entry.id)"
                    @keydown="emit('move', $event, index)"
                >
                    <GameCover
                        class="card-cover"
                        :name="card.entry.name"
                        :cover-url="card.entry.coverUrl"
                    />
                    <span class="card-name"><GameName
                        :name="card.entry.name"
                        :release="card.entry.release"
                        small
                    /></span>
                </button>
            </li>
            <!-- Right after its card, across the grid: the row's other cards fill in before it. -->
            <li
                v-if="index === openIndex"
                id="game-panel"
                class="game"
                @keydown.esc="emit('fold')"
            >
                <slot
                    name="panel"
                    :card="card"
                />
            </li>
        </template>
    </ul>
</template>

<style scoped>
/* Square cards, as many to a row as the width holds: two on a phone. Dense, so that the cards after
   the open one fill its row, the panel coming below. */
.games {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr));
  grid-auto-flow: dense;
  gap: 16px;
  margin: 16px 0 24px;
  padding: 0;
  list-style: none;
}

.game-card {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  padding: 0;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-surface);
  font: inherit;
  text-align: left;
  color: var(--look-text);
  cursor: pointer;
}

.game-card:hover {
  border-color: var(--look-accent);
}

.game-card:focus-visible {
  outline: 3px solid var(--look-focus);
  outline-offset: 2px;
}

.game-card.open {
  border-color: var(--look-accent);
  box-shadow: 0 0 0 2px var(--look-accent);
}

/* The cover across the card's top, square-cornered within it. The name below it fills the square. */
.game-card .card-cover {
  flex: none;
  border-radius: 0;
}

.game-card .card-cover.placeholder {
  font-size: 40px;
}

/* The name and release on two lines at most, a long name cut short: the panel gives it whole. */
.card-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 8px 28px 8px 10px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

/* A disclosure's arrow in the bottom corner, turned up while the panel is open. */
.game-card::after {
  content: '';
  position: absolute;
  right: 12px;
  bottom: 14px;
  width: 6px;
  height: 6px;
  border-right: 2px solid var(--look-muted);
  border-bottom: 2px solid var(--look-muted);
  transform: rotate(45deg);
}

.game-card.open::after {
  bottom: 10px;
  border-color: var(--look-accent);
  transform: rotate(225deg);
}

.game {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  border: var(--look-border-width) var(--look-border-style) var(--look-accent);
  border-radius: 8px;
  background: var(--look-surface);
}

@media (min-width: 640px) {
  .game {
    grid-template-columns: 240px minmax(0, 1fr);
  }
}
</style>
