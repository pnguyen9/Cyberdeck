import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { PlayerSettings } from '../settings/playerSettings'

/** What moves the story on by itself, which the menu's ☰ tells: auto mode, skipping, or nothing. */
export type RunningMode = 'auto' | 'skip' | null

/**
 * What ☰ tells screen readers: whether auto mode or skipping moves the story. Its glow shows the same on screen, so
 * the story never runs unseen behind a folded menu.
 */
export function menuButtonLabel(running: RunningMode, messages: Pick<Messages['player'], 'menu' | 'menuAuto' | 'menuSkipping'>): string {
    switch (running) {
        case 'auto':
            return messages.menuAuto
        case 'skip':
            return messages.menuSkipping
        case null:
            return messages.menu
    }
}

export interface MenuFoldingDependencies {
    /** The player's settings: how the menu's buttons show, and whether they are folded by hand. */
    settings: Ref<PlayerSettings>
    step: () => PlayerStep
    /** Whether auto mode or skipping, not the player, moved the story to this step. */
    isReachedByItself: (step: PlayerStep) => boolean
    isAuto: () => boolean
    isSkipping: () => boolean
    toggleAuto: () => void
    takeOverFromAuto: () => void
}

export interface MenuFolding {
    /** Only ☰ shows of the menu, its buttons folded away. Their keys still work. */
    readonly isMenuFolded: ComputedRef<boolean>
    readonly running: ComputedRef<RunningMode>
    /** A button of the menu pressed, other than Auto: it takes over from auto mode, then does its action. */
    fromMenu: (action: () => void) => void
    /** The Auto button, which does not take over from auto mode as the others do. */
    autoFromMenu: () => void
    /** ☰ pressed: folds or unfolds the buttons, as the settings say they show. */
    toggleMenu: () => void
}

/**
 * The menu's buttons: always shown, folded and unfolded by hand with ☰ (a setting kept), or shown
 * when needed, ☰ unfolding them for one use. A button used folds them again, and so does the story
 * moving on, unless auto mode or skipping moved it.
 */
export function useMenuFolding(dependencies: MenuFoldingDependencies): MenuFolding {
    const { settings } = dependencies
    /** Unfolded by ☰ for one use, when the menu's buttons are shown when needed. */
    const isMenuUnfoldedOnce = ref(false)

    const isMenuFolded = computed(() => {
        switch (settings.value.menuButtons) {
            case 'always':
                return false
            case 'byHand':
                return settings.value.menuFolded
            case 'whenNeeded':
                return !isMenuUnfoldedOnce.value
        }
    })

    const running = computed((): RunningMode => dependencies.isAuto() ? 'auto' : dependencies.isSkipping() ? 'skip' : null)

    function foldOnceUsed() {
        isMenuUnfoldedOnce.value = false
    }

    function fromMenu(action: () => void) {
        dependencies.takeOverFromAuto()
        foldOnceUsed()
        action()
    }

    function autoFromMenu() {
        foldOnceUsed()
        dependencies.toggleAuto()
    }

    function toggleMenu() {
        if (settings.value.menuButtons === 'byHand') {
            settings.value = { ...settings.value, menuFolded: !settings.value.menuFolded }
        } else if (settings.value.menuButtons === 'whenNeeded') {
            isMenuUnfoldedOnce.value = !isMenuUnfoldedOnce.value
        }
    }

    watch(dependencies.step, step => {
        if (!dependencies.isReachedByItself(step)) {
            foldOnceUsed()
        }
    })

    return { isMenuFolded, running, fromMenu, autoFromMenu, toggleMenu }
}
