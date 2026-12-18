/**
 * The library's grid of cards:
 * - the card selected, which Tab stops at and the arrows move from;
 * - the card unfolded in a panel below its row;
 * - where the focus goes as questions are asked and games removed.
 */

import type { Locale } from '@cyberdeck/stage'
import { computed, nextTick, ref, shallowReadonly, watch } from 'vue'
import { movedCardIndex } from './gameGrid'
import { panelText as wordedPanel, type PanelWords } from './gamePanelText'
import type { LibraryEntry } from '../model/gameLibrary'
import type { LibraryScreen } from './libraryScreen'
import type { OpenGameMemory } from './openGameMemory'
import type { LibraryGames } from './useLibraryGames'
import type { LibraryQuestions } from './useLibraryQuestions'

export interface LibraryPanelDependencies {
    games: Pick<LibraryGames, 'entries' | 'cards' | 'remove' | 'refresh'>
    questions: Pick<LibraryQuestions, 'confirming' | 'questionFor' | 'cancelQuestion'>
    profileId: () => string
    openGames: OpenGameMemory
    screen: Pick<LibraryScreen, 'focusCard' | 'focusCancel' | 'focusAsking' | 'columnCount'>
    locale: () => Locale
    messages: () => PanelWords
}

/** The keys that move between cards, with the modifiers that leave them to the browser. */
export type CardKey = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'preventDefault'>

export type LibraryPanel = ReturnType<typeof useLibraryPanel>

export function useLibraryPanel(dependencies: LibraryPanelDependencies) {
    const { games, questions, profileId, openGames, screen, locale, messages } = dependencies
    const { cards } = games
    const { confirming } = questions

    /** The game whose card is unfolded, its full card in a panel below the card's row. */
    const openGameId = ref<string | null>(openGames.get(profileId()))
    /** The card Tab stops at in the grid, and the arrows move from: the last one focused or clicked. */
    const selectedGameId = ref<string | null>(openGameId.value)
    const openIndex = computed(() => cards.value.findIndex(card => card.entry.id === openGameId.value))
    const selectedIndex = computed(() => Math.max(cards.value.findIndex(card => card.entry.id === selectedGameId.value), 0))
    /** The game whose credits are shown under its panel. */
    const shownCredits = ref<string | null>(null)
    /** The open panel's sentences, with the question its game waits for; null while every card is folded. */
    const panelText = computed(() => {
        const card = cards.value[openIndex.value]

        if (card === undefined) {
            return null
        }
        return wordedPanel(card, questions.questionFor(card.entry.id), messages(), locale())
    })

    watch(openGameId, gameId => {
        if (gameId === null) {
            openGames.forget(profileId())
        } else {
            openGames.remember(profileId(), gameId)
        }
    })

    // A game removed or erased folds away: installed again, it shows closed, as any new game. Told as
    // soon as the list is read, before the rest of the library is.
    watch(games.entries, listed => {
        if (!listed.some(entry => entry.id === openGameId.value)) {
            openGameId.value = null
        }
    }, { flush: 'sync' })

    /** A question asked takes the focus to its Cancel, the button that changes nothing. */
    watch(confirming, async (asked, before) => {
        if (asked !== null && before === null) {
            await nextTick()
            screen.focusCancel()
        }
    })

    /** Reads the library, then gives the focus back to the card left unfolded, back from playing its game. */
    async function start() {
        await games.refresh()
        const remembered = openGameId.value

        if (remembered !== null) {
            await nextTick()
            screen.focusCard(remembered)
        }
    }

    function select(gameId: string) {
        selectedGameId.value = gameId
    }

    function toggleGame(gameId: string) {
        selectedGameId.value = gameId
        questions.cancelQuestion()
        openGameId.value = openGameId.value === gameId ? null : gameId
    }

    function moveBetweenCards(event: CardKey, index: number) {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return
        }
        const moved = movedCardIndex(event.key, index, cards.value.length, screen.columnCount())

        if (moved === null) {
            return
        }
        event.preventDefault()
        const gameId = cards.value[moved]?.entry.id

        if (gameId !== undefined) {
            selectedGameId.value = gameId
            screen.focusCard(gameId)
        }
    }

    /** A question cancelled: the focus goes back to the button that asked it. */
    async function cancelQuestion() {
        const action = confirming.value?.action

        questions.cancelQuestion()
        await nextTick()

        if (action !== undefined) {
            screen.focusAsking(action)
        }
    }

    /** Escape in the panel cancels its question, if it asks one, or else folds it, the focus back on its card. */
    function foldPanel() {
        const gameId = openGameId.value

        if (gameId === null) {
            return
        }

        if (confirming.value !== null) {
            void cancelQuestion()
            return
        }
        openGameId.value = null
        screen.focusCard(gameId)
    }

    /** The focus moves on to the card that takes the removed game's place, or the one before it at the end. */
    async function remove(entry: LibraryEntry) {
        const index = cards.value.findIndex(card => card.entry.id === entry.id)

        await games.remove(entry)
        const next = cards.value[Math.min(index, cards.value.length - 1)]?.entry.id

        if (next !== undefined) {
            selectedGameId.value = next
            await nextTick()
            screen.focusCard(next)
        }
    }

    function toggleCredits(gameId: string) {
        shownCredits.value = shownCredits.value === gameId ? null : gameId
    }

    return {
        openGameId: shallowReadonly(openGameId),
        openIndex,
        selectedIndex,
        shownCredits,
        panelText,
        start,
        select,
        toggleGame,
        moveBetweenCards,
        cancelQuestion,
        foldPanel,
        remove,
        toggleCredits,
    }
}
