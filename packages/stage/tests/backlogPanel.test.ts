import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useBacklogPanel, type BacklogLine, type BacklogLinesOnScreen } from '../src/player/useBacklogPanel'
import { inScope, stopScopes } from './effectScopes'

afterEach(stopScopes)

/** Lines of the log, each 100 pixels high. */
const LINE_HEIGHT = 100

function linesOf(count: number): BacklogLine[] {
    return Array.from({ length: count }, (_unused, index) => ({ stopIndex: index, speaker: null, text: `Line ${String(index)}.`, styles: [], isChoice: false }))
}

/** The log's lines on a screen 250 pixels high, the keyboard on `focusedIndex`. */
function onScreen(count: number, focusedIndex: number): BacklogLinesOnScreen {
    return { count, focusedIndex, screenHeight: () => 250, lineTop: index => index * LINE_HEIGHT }
}

function backlogOver(lines: BacklogLine[], lockedNote: string | null = null) {
    const shown = ref(lines)
    const backlog = inScope(() => useBacklogPanel({ lines: () => shown.value, lockedNote: () => lockedNote }))

    return { backlog, shown }
}

describe('the log\'s lines', () => {
    it('keep their styles without shaking, so that a list scrolled through stays still', () => {
        const line = { stopIndex: 0, speaker: null, text: 'Hey', styles: [{ start: 0, end: 3, properties: ['shaking', 'bold'] }], isChoice: false }
        const { backlog } = backlogOver([line])
        const classes = backlog.shownLines.value[0]?.runs.flatMap(run => run.classes)

        expect(classes).toContain('style-bold')
        expect(classes).not.toContain('style-shaking')
        expect(backlog.shownLines.value[0]?.runs.map(run => run.text).join('')).toBe('Hey')
    })

    it('are stopped at by Tab on the most recent one until another is focused, and again when the log grows', async () => {
        const { backlog, shown } = backlogOver(linesOf(3))

        expect(backlog.tabLineIndex.value).toBe(2)
        backlog.onLineFocus(0)
        expect(backlog.tabLineIndex.value).toBe(0)
        shown.value = linesOf(5)
        await nextTick()
        expect(backlog.tabLineIndex.value).toBe(4)
    })
})

describe('the keys of the log', () => {
    it('keep the scrolling keys for the log, scrolling it, and leave the others to the story', () => {
        const { backlog } = backlogOver(linesOf(3))

        expect(backlog.pressKey('PageUp')).toBe('contained')
        expect(backlog.pressKey('End')).toBe('contained')
        expect(backlog.pressKey('Space')).toBe('unused')
    })

    it('enter the lines on the most recent one, or on the first for Home', () => {
        const { backlog } = backlogOver(linesOf(6))

        expect(backlog.lineToFocus('ArrowUp', onScreen(6, -1))).toBe(5)
        expect(backlog.lineToFocus('ArrowDown', onScreen(6, -1))).toBe(5)
        expect(backlog.lineToFocus('PageUp', onScreen(6, -1))).toBe(2)
        expect(backlog.lineToFocus('Home', onScreen(6, -1))).toBe(0)
        expect(backlog.lineToFocus('End', onScreen(6, 1))).toBe(5)
    })

    it('move one line with the arrows, staying at either end', () => {
        const { backlog } = backlogOver(linesOf(6))

        expect(backlog.lineToFocus('ArrowUp', onScreen(6, 3))).toBe(2)
        expect(backlog.lineToFocus('ArrowDown', onScreen(6, 3))).toBe(4)
        expect(backlog.lineToFocus('ArrowUp', onScreen(6, 0))).toBe(0)
        expect(backlog.lineToFocus('ArrowDown', onScreen(6, 5))).toBe(5)
    })

    it('move a screen\'s worth with Page Up and Page Down, to the last line that way when none is that far', () => {
        const { backlog } = backlogOver(linesOf(6))

        expect(backlog.lineToFocus('PageDown', onScreen(6, 0))).toBe(3)
        expect(backlog.lineToFocus('PageUp', onScreen(6, 5))).toBe(2)
        expect(backlog.lineToFocus('PageDown', onScreen(6, 4))).toBe(5)
        expect(backlog.lineToFocus('PageUp', onScreen(6, 0))).toBe(0)
    })

    it('leave other keys, a locked log and an empty one to the list', () => {
        expect(backlogOver(linesOf(6)).backlog.lineToFocus('Enter', onScreen(6, 2))).toBeNull()

        const locked = backlogOver(linesOf(6), 'Played as a game.')

        expect(locked.backlog.isLocked.value).toBe(true)
        expect(locked.backlog.lineToFocus('Home', onScreen(6, -1))).toBeNull()
        expect(backlogOver([]).backlog.lineToFocus('End', onScreen(0, -1))).toBeNull()
    })
})
