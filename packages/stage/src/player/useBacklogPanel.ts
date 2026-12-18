import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { SCROLLING_KEYS, scrollingKeyUse, steppedIndex } from '../app/useDialogFocus'
import type { KeyUse } from '../input/keyUse'
import { textRuns, type StyledPart } from '../shared/textRuns'

/** A line of the log: a page read, or an option picked (`isChoice`), and the stop it goes back to. */
export interface BacklogLine {
    stopIndex: number
    speaker: string | null
    text: string
    styles: readonly StyledPart[]
    isChoice: boolean
}

export interface BacklogPanelDependencies {
    lines: () => readonly BacklogLine[]
    /** In a part played as a game, why the lines can only be read, not gone back to. */
    lockedNote: () => string | null | undefined
}

/** The log's lines as the view shows them, measured on screen when a key moves a screen's worth. */
export interface BacklogLinesOnScreen {
    count: number
    /** The line the keyboard is on. -1 when it is on none of them. */
    focusedIndex: number
    /** The height of the list's visible part. */
    screenHeight: () => number
    /** Where the top of a line stands on screen. */
    lineTop: (index: number) => number
}

export interface BacklogPanel {
    /** Lines in their styles as they were read, without shaking: a list scrolled through stays still. */
    shownLines: ComputedRef<(BacklogLine & { runs: ReturnType<typeof textRuns> })[]>
    /** In a part played as a game, the lines cannot be gone back to, and the list itself scrolls. */
    isLocked: ComputedRef<boolean>
    /**
     * The line Tab stops at, the others reached with the arrows: the most recent one until another is
     * focused, so that the Close button is a Tab away whatever the length of the log.
     */
    tabLineIndex: Readonly<Ref<number>>
    onLineFocus: (index: number) => void
    /** The line a key moves the keyboard to. Null for a key the log leaves to the list. */
    lineToFocus: (code: string, lines: BacklogLinesOnScreen) => number | null
    /** The keys that move through the log stay the log's: none of them reaches the story behind. */
    pressKey: (code: string) => KeyUse
}

/**
 * The log, read from line to line:
 * - up and down move one line;
 * - Page Up and Page Down move a screen's worth;
 * - Home and End go to the first line and the most recent one.
 *
 * From the list itself, the first key lands on the most recent line, or on the first one for Home.
 * A locked list has no lines to focus and scrolls as any list.
 */
export function useBacklogPanel(dependencies: BacklogPanelDependencies): BacklogPanel {
    const isLocked = computed(() => dependencies.lockedNote() != null)
    const tabLineIndex = ref(dependencies.lines().length - 1)

    watch(() => dependencies.lines().length, length => {
        tabLineIndex.value = length - 1
    })

    function lineToFocus(code: string, lines: BacklogLinesOnScreen): number | null {
        if (!SCROLLING_KEYS.has(code) || isLocked.value || lines.count === 0) {
            return null
        }
        const lastIndex = lines.count - 1

        if (code === 'Home' || code === 'End') {
            return code === 'Home' ? 0 : lastIndex
        }

        if (code === 'ArrowUp' || code === 'ArrowDown') {
            return steppedIndex(lines.count, lines.focusedIndex, { step: code === 'ArrowUp' ? -1 : 1, enteringIndex: lastIndex, wraps: false })
        }
        return lineAScreenAway(lines, lines.focusedIndex === -1 ? lastIndex : lines.focusedIndex, code === 'PageDown' ? 1 : -1)
    }

    return {
        shownLines: computed(() => dependencies.lines().map(line => ({
            ...line,
            runs: textRuns(
                line.text,
                line.text.length,
                line.styles.map(part => ({ ...part, properties: part.properties.filter(property => property !== 'shaking') })),
            ),
        }))),
        isLocked,
        tabLineIndex,
        onLineFocus: index => {
            tabLineIndex.value = index
        },
        lineToFocus,
        pressKey: scrollingKeyUse,
    }
}

/**
 * The line about a screen's height above or below another, the last one that way when none is that
 * far. Measured on screen, so that the stage's scale cancels out.
 */
function lineAScreenAway(lines: BacklogLinesOnScreen, fromIndex: number, direction: 1 | -1): number {
    const wantedTop = lines.lineTop(fromIndex) + direction * lines.screenHeight()
    let target = fromIndex

    for (let index = fromIndex + direction; index >= 0 && index < lines.count; index += direction) {
        target = index
        const top = lines.lineTop(index)

        if (direction > 0 ? top >= wantedTop : top <= wantedTop) {
            break
        }
    }
    return target
}
