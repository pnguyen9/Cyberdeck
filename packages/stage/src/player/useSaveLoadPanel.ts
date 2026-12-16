import { computed, type ComputedRef } from 'vue'
import { scrollingKeyUse } from '../app/useDialogFocus'
import type { saveLoadMessages } from '../i18n/saveLoadMessages'
import type { KeyUse } from '../input/keyUse'

export interface SaveLoadPanelDependencies {
    mode: () => 'save' | 'load'
    messages: () => Pick<typeof saveLoadMessages.en, 'save' | 'load'>
}

export interface SaveLoadPanel {
    /** The panel's title, also its name for screen readers: Save or Load. */
    title: ComputedRef<string>
    /** The keys scrolling the slots stay the panel's: none of them reaches the story behind. */
    pressKey: (code: string) => KeyUse
}

/** The panel saving the playthrough to a slot, or loading one. */
export function useSaveLoadPanel(dependencies: SaveLoadPanelDependencies): SaveLoadPanel {
    return {
        title: computed(() => dependencies.mode() === 'save' ? dependencies.messages().save : dependencies.messages().load),
        pressKey: scrollingKeyUse,
    }
}
