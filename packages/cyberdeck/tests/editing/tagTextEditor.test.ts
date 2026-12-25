import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import type { TagVocabulary } from '../../src/editing/tagText'
import { TAG_TEMPLATES, TAG_TEMPLATES_BY_GROUP } from '../../src/editing/tagTemplates'
import type { TextField } from '../../src/editing/textField'
import { textPieces, useTagTextEditor, type PressedKeys } from '../../src/editing/useTagTextEditor'
import { DEFAULT_SHORTCUTS } from '../../src/shortcuts/shortcuts'
import { messagesIn } from '../../src/i18n/messages'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const VOCABULARY: TagVocabulary = {
    characters: [{ name: 'Marie', expressions: ['normal', 'smile'] }],
    backgrounds: ['classroom', 'rooftop'],
    music: [],
    sounds: [],
    illustrations: [],
    videos: [],
    positions: ['left', 'right'],
    decisions: [],
    counters: [],
    endings: [],
    scenes: [],
    styles: [],
    memories: [],
}

/** A field kept in memory, which reports its changes as the browser's input event does, its caret marker at a fixed place. */
function memoryField(initial: string, onInput: (value: string) => void) {
    const state = { value: initial, start: initial.length, end: initial.length }
    const followScroll = vi.fn()
    const field: TextField = {
        caretBox: () => ({ left: 30, top: 20, height: 16 }),
        followScroll,
        read: () => ({ ...state }),
        select: (start, end) => {
            state.start = start
            state.end = end
        },
        replace: (from, to, replacement) => {
            state.value = state.value.slice(0, from) + replacement + state.value.slice(to)
            state.start = from + replacement.length
            state.end = state.start
            onInput(state.value)
        },
    }

    return { state, field, followScroll }
}

/** An editor over `textWithCaret`, the caret where `|` is, focused. */
function editorOver(textWithCaret: string, shortcuts = DEFAULT_SHORTCUTS) {
    const caret = textWithCaret.indexOf('|')
    const text = ref(textWithCaret.replace('|', ''))
    const submit = vi.fn()
    const cancel = vi.fn()
    // The field's changes reach the editor as the browser's input events reach the view.
    const relay: { input: (value: string) => void } = { input: () => undefined }
    const { state, field, followScroll } = memoryField(text.value, value => relay.input(value))

    field.select(caret, caret)
    const editor = useTagTextEditor({
        text,
        field,
        vocabulary: () => VOCABULARY,
        layout: () => layout,
        locale: () => 'en',
        shortcuts: () => shortcuts,
        messages: () => messagesIn('en').tagText,
        submit,
        cancel,
    })

    relay.input = editor.input
    editor.focus()
    return { editor, text, state, submit, cancel, followScroll }
}

const press = (key: string, modifiers: Partial<PressedKeys> = {}): PressedKeys => ({
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...modifiers,
})

describe('useTagTextEditor', () => {
    it('suggests what may follow in the tag being typed, the arrows choosing and Enter taking one', () => {
        const { editor, text } = editorOver('[bg: |')

        expect(editor.completion.value?.items.map(item => item.label)).toEqual(['classroom', 'rooftop'])
        expect(editor.pressKey(press('ArrowDown'))).toBe('used')
        expect(editor.chosenIndex.value).toBe(1)
        expect(editor.pressKey(press('ArrowDown'))).toBe('used')
        expect(editor.chosenIndex.value).toBe(0)
        expect(editor.pressKey(press('ArrowUp'))).toBe('used')
        expect(editor.pressKey(press('Enter'))).toBe('used')
        expect(text.value).toBe('[bg: rooftop]')
        expect(editor.completion.value).toBeNull()
    })

    it('does not close a tag twice when its bracket is already there', () => {
        const { editor, text } = editorOver('[bg: r|]')

        editor.accept(0)
        expect(text.value).toBe('[bg: rooftop]')
    })

    it('closes the suggestions on Escape, keeping the key from the page; Escape then cancels', () => {
        const { editor, cancel } = editorOver('[bg: |')

        expect(editor.pressKey(press('Escape'))).toBe('usedHere')
        expect(editor.completion.value).toBeNull()
        expect(cancel).not.toHaveBeenCalled()
        expect(editor.pressKey(press('Escape'))).toBe('used')
        expect(cancel).toHaveBeenCalledOnce()
    })

    it('saves on its shortcut, Enter alone being left to the field', () => {
        const { editor, submit } = editorOver('Hi.|')

        expect(editor.pressKey(press('Enter'))).toBe('unused')
        expect(editor.pressKey(press('Enter', { ctrlKey: true }))).toBe('used')
        expect(submit).toHaveBeenCalledOnce()
    })

    it('removes a tag whole with Backspace before the caret and Delete after it', () => {
        const before = editorOver('A [shake]|B')

        expect(before.editor.pressKey(press('Backspace'))).toBe('used')
        expect(before.text.value).toBe('A B')
        const after = editorOver('A |[shake]B')

        expect(after.editor.pressKey(press('Delete'))).toBe('used')
        expect(after.text.value).toBe('A B')
        expect(editorOver('A |B').editor.pressKey(press('Backspace'))).toBe('unused')
    })

    it('steps over a tag with the arrows alone, and into it with their shortcuts', () => {
        const { editor, state } = editorOver('A [shake]|B')

        expect(editor.pressKey(press('ArrowLeft', { shiftKey: true }))).toBe('unused')
        expect(editor.pressKey(press('ArrowLeft', { altKey: true }))).toBe('used')
        expect(state.start).toBe(8)
        state.start = 9
        state.end = 9
        expect(editor.pressKey(press('ArrowLeft'))).toBe('used')
        expect(state.start).toBe(2)
        expect(editor.pressKey(press('ArrowRight', { altKey: true }))).toBe('used')
        expect(state.start).toBe(8)
    })

    it('leaves the keys alone while text is selected', () => {
        const { editor, state, text } = editorOver('A [shake]|B')

        state.start = 0
        editor.refreshCaret()
        expect(editor.completion.value).toBeNull()
        expect(editor.pressKey(press('Backspace'))).toBe('unused')
        expect(text.value).toBe('A [shake]B')
    })

    it('inserts a template with the caret where its bar is, closing the menu', () => {
        const { editor, text, state } = editorOver('Hi. |')

        editor.toggleMenu()
        editor.insertTemplate('[if: |]\n\n[end]')
        expect(text.value).toBe('Hi. [if: ]\n\n[end]')
        expect(state.start).toBe(9)
        expect(editor.isMenuOpen.value).toBe(false)
    })

    it('places the suggestions under the caret once drawn, the layer scrolled with the field', async () => {
        const { editor, followScroll } = editorOver('[bg: |')

        expect(editor.completionPosition.value).toEqual({ left: 0, top: 0 })
        await nextTick()
        expect(followScroll).toHaveBeenCalled()
        expect(editor.completionPosition.value).toEqual({ left: 30, top: 40 })
    })

    it('reads the caret again on a key release only when it moved', async () => {
        const { editor, state, followScroll } = editorOver('Hi.|')

        await nextTick()
        followScroll.mockClear()
        editor.keyReleased()
        await nextTick()
        expect(followScroll).not.toHaveBeenCalled()
        state.start = 1
        state.end = 1
        editor.keyReleased()
        await nextTick()
        expect(followScroll).toHaveBeenCalledOnce()
    })

    it('says the problem of the tag by the caret, or else how to step into it', () => {
        const wrong = editorOver('[enter: Marie left right]|')

        expect(wrong.editor.caretProblem.value).not.toBeNull()
        expect(wrong.editor.tagHint.value).toBeNull()
        const right = editorOver('[shake]|')

        expect(right.editor.caretProblem.value).toBeNull()
        expect(right.editor.tagHint.value).toBe(messagesIn('en').tagText.enterTagHint({ keys: 'Alt+←' }))
        right.editor.blur()
        expect(right.editor.tagHint.value).toBeNull()
        expect(right.editor.pieces.value.some(piece => piece.type === 'caret')).toBe(false)
    })

    it('says to click inside the tag when no shortcut steps into it', () => {
        const { editor } = editorOver('[shake]|', { ...DEFAULT_SHORTCUTS, enterTagBefore: [] })

        expect(editor.tagHint.value).toBe(messagesIn('en').tagText.enterTagHintClick)
    })
})

describe('textPieces', () => {
    const noProblem = () => null

    it('cuts the text into plain pieces and chips, the caret marked inside a chip or between pieces', () => {
        expect(textPieces('A [shake]B', 5, noProblem)).toEqual([
            { type: 'text', text: 'A ' },
            { type: 'chip', before: '[sh', after: 'ake]', hasCaret: true, kind: 'stage', problem: null },
            { type: 'text', text: 'B' },
            { type: 'text', text: '​' },
        ])
        expect(textPieces('A [shake]', 1, noProblem).slice(0, 3)).toEqual([
            { type: 'text', text: 'A' },
            { type: 'caret' },
            { type: 'text', text: ' ' },
        ])
    })

    it('draws no caret without one, and marks a chip with its problem', () => {
        const pieces = textPieces('[shake]', null, () => 'Wrong.')

        expect(pieces).toEqual([
            { type: 'text', text: '' },
            { type: 'chip', before: '[shake]', after: '', hasCaret: false, kind: 'stage', problem: 'Wrong.' },
            { type: 'text', text: '' },
            { type: 'text', text: '​' },
        ])
    })
})

describe('tag templates', () => {
    it('lists every template once, under its group, the groups in the menu\'s order', () => {
        expect(TAG_TEMPLATES_BY_GROUP.map(({ group }) => group)).toEqual(['stage', 'screen', 'characters', 'story'])
        expect(TAG_TEMPLATES_BY_GROUP.every(({ group, templates }) => templates.every(template => template.group === group))).toBe(true)
        expect(TAG_TEMPLATES_BY_GROUP.flatMap(({ templates }) => templates)).toEqual(TAG_TEMPLATES)
    })
})
