import { journalOf, type Journal, type PlayableStory, type PlayerSnapshot } from '@cyberdeck/core'
import { computed, type ComputedRef } from 'vue'
import { scrollingKeyUse } from '../app/useDialogFocus'
import type { Messages } from '../i18n/messages'
import type { KeyUse } from '../input/keyUse'

export interface JournalPanelDependencies {
    story: () => PlayableStory
    snapshot: () => PlayerSnapshot
    endingIds: () => readonly string[]
    messages: () => Pick<Messages['story'], 'endingsReached'>
}

export interface JournalPanel {
    journal: ComputedRef<Journal>
    /** Nothing shown yet: no entry, and no endings to count. */
    isEmpty: ComputedRef<boolean>
    /** The endings' heading, with how many were reached of all of them. Null while the endings are not shown. */
    endingsHeading: ComputedRef<string | null>
    /** The keys scrolling the entries stay the journal's: none of them reaches the story behind. */
    pressKey: (code: string) => KeyUse
}

/**
 * What the player holds, as far as the author shows it: the items of a bag, a counter's number, the
 * endings reached.
 */
export function useJournalPanel(dependencies: JournalPanelDependencies): JournalPanel {
    const journal = computed(() => journalOf(dependencies.story().project, dependencies.snapshot(), dependencies.endingIds()))

    return {
        journal,
        isEmpty: computed(() => journal.value.entries.length === 0 && journal.value.endings === null),
        endingsHeading: computed(() => {
            const endings = journal.value.endings

            return endings === null ? null : dependencies.messages().endingsReached({ reached: endings.reached.length, total: endings.total })
        }),
        pressKey: scrollingKeyUse,
    }
}
