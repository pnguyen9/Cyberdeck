<script setup lang="ts">
import ActionRow from '../components/ActionRow.vue'
import ConfirmationQuestion from '../components/ConfirmationQuestion.vue'
import { useDatajackSection } from '../i18n/messages'
import type { RemovedFolderGame } from '../model/folderGames'

/**
 * The desktop player's games folders: the buttons opening the player's own and looking through them all, the
 * question offering a removed game's file to the trash, and the games the player removed that are still there.
 */
defineProps<{
    lookLabel: string
    isLooking: boolean
    trashQuestion: string | null
    removedGames: readonly { removed: RemovedFolderGame; text: string }[]
}>()
const emit = defineEmits<{
    look: []
    open: []
    trash: []
    keep: []
    installAgain: [removed: RemovedFolderGame]
}>()

const text = useDatajackSection('library')
</script>

<template>
    <div class="games-folder">
        <ActionRow>
            <button
                class="button look-button"
                type="button"
                :disabled="isLooking"
                @click="emit('look')"
            >{{ lookLabel }}</button>
            <button
                class="button open-folder-button"
                type="button"
                @click="emit('open')"
            >{{ text.openGamesFolder }}</button>
        </ActionRow>
        <ConfirmationQuestion
            v-if="trashQuestion !== null"
            class="trash-question"
            :question="trashQuestion"
            :cancel-label="text.keepFile"
            @cancel="emit('keep')"
        >
            <button
                class="button danger"
                @click="emit('trash')"
            >{{ text.trashFile }}</button>
        </ConfirmationQuestion>
        <section
            v-if="removedGames.length > 0"
            class="removed-games"
            aria-labelledby="removed-games-title"
        >
            <h2 id="removed-games-title">{{ text.removedGames }}</h2>
            <ul>
                <li
                    v-for="game in removedGames"
                    :key="game.removed.gameId"
                    class="removed-game"
                >
                    <span>{{ game.text }}</span>
                    <button
                        class="button install-again"
                        type="button"
                        @click="emit('installAgain', game.removed)"
                    >{{ text.installAgain }}</button>
                </li>
            </ul>
        </section>
    </div>
</template>

<style scoped>
.games-folder {
  margin: 0 0 8px;
}

.removed-games h2 {
  margin: 16px 0 4px;
  font-size: 15px;
}

.removed-games ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.removed-game {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 4px 0;
  color: var(--look-muted);
}
</style>
