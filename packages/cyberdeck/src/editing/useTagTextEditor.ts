import type { PageLayout } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { computed, nextTick, readonly, ref, type Ref } from 'vue'
import { actionFor, firstKeysOf, type ShortcutMap } from '../shortcuts/shortcuts'
import { completionAt, tagEndingAt, tagKind, tagProblem, tagsIn, tagStartingAt, type Completion, type TagVocabulary } from './tagText'
import type { TextField } from './textField'
import type { Messages } from '../i18n/messages'

export type TextPiece =
    | { type: 'text'; text: string }
    | { type: 'caret' }
    | { type: 'chip'; before: string; after: string; hasCaret: boolean; kind: string; problem: string | null }

/** The keys of a key press, as the editor reads them. */
export type PressedKeys = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>

/**
 * What the editor made of a key press. `unused` leaves it to the field; `used` takes it, the field's own action
 * cancelled; `usedHere` also keeps it from the keys of the page around the editor.
 */
export type KeyUse = 'unused' | 'used' | 'usedHere'

export interface TagTextEditorOptions {
    /** The text edited, which the field shows. */
    text: Ref<string>
    field: TextField
    vocabulary: () => TagVocabulary
    layout: () => PageLayout
    locale: () => Locale
    shortcuts: () => ShortcutMap
    messages: () => Messages['tagText']
    submit: () => void
    cancel: () => void
}

/** The room between the line of the caret and the suggestions under it, in pixels. */
const SUGGESTIONS_GAP = 4

/** The keys that act on the tag beside the caret: removing it whole, or stepping over it. */
const CHIP_KEYS: Readonly<Record<string, { side: 'before' | 'after'; action: 'remove' | 'stepOver' }>> = {
    Backspace: { side: 'before', action: 'remove' },
    Delete: { side: 'after', action: 'remove' },
    ArrowLeft: { side: 'before', action: 'stepOver' },
    ArrowRight: { side: 'after', action: 'stepOver' },
}

/**
 * The text cut into plain pieces and chips, with a marker where the caret is, for placing
 * suggestions. `caret` is null while the field has no focus.
 */
export function textPieces(value: string, caret: number | null, problemOf: (content: string) => string | null): TextPiece[] {
    const result: TextPiece[] = []
    const pushText = (from: number, to: number) => {
        if (caret !== null && caret >= from && caret <= to) {
            result.push({ type: 'text', text: value.slice(from, caret) }, { type: 'caret' }, { type: 'text', text: value.slice(caret, to) })
        } else {
            result.push({ type: 'text', text: value.slice(from, to) })
        }
    }
    let position = 0

    for (const tag of tagsIn(value)) {
        pushText(position, tag.start)
        const caretInside = caret !== null && caret > tag.start && caret < tag.end
        const split = caretInside ? caret - tag.start : tag.end - tag.start

        result.push({
            type: 'chip',
            before: value.slice(tag.start, tag.start + split),
            after: value.slice(tag.start + split, tag.end),
            hasCaret: caretInside,
            kind: tagKind(tag.content),
            problem: problemOf(tag.content),
        })
        position = tag.end
    }
    pushText(position, value.length)
    // A final line break needs something after it to take a line in the layer.
    result.push({ type: 'text', text: '​' })
    return result
}

/**
 * Text where tags are drawn as chips: the caret and the selection read from the field, the
 * suggestions for the tag being typed, the problem of the tag by the caret, and what the keys do.
 * Backspace and Delete remove a chip whole, the arrows step over it, the shortcuts step into it.
 */
export function useTagTextEditor(options: TagTextEditorOptions) {
    const { text, field } = options
    const caret = ref(0)
    const hasFocus = ref(false)
    const completion = ref<Completion | null>(null)
    const chosenIndex = ref(0)
    const isMenuOpen = ref(false)
    /** Where the suggestions are drawn in the field, in pixels from its top left corner. */
    const completionPosition = ref({ left: 0, top: 0 })
    /** Where the selection ended at the last refresh, with `caret` where it started. */
    let selectionEnd = 0
    /**
     * The problem of each tag, kept by its content so that the import runs once per distinct tag. A new
     * vocabulary or language starts a new cache.
     */
    const problemCache = computed(() => ({ vocabulary: options.vocabulary(), locale: options.locale(), problems: new Map<string, string | null>() }))

    const problemOf = (content: string) => {
        const { vocabulary, locale: problemLocale, problems } = problemCache.value

        if (!problems.has(content)) {
            problems.set(content, tagProblem(content, vocabulary, options.layout(), problemLocale))
        }
        return problems.get(content) ?? null
    }

    const pieces = computed(() => textPieces(text.value, hasFocus.value ? caret.value : null, problemOf))

    /** The problem of the tag the caret is in or next to, said under the text. */
    const caretProblem = computed(() => {
        if (!hasFocus.value) {
            return null
        }
        const tag = tagsIn(text.value).find(candidate => caret.value >= candidate.start && caret.value <= candidate.end)

        return tag === undefined ? null : problemOf(tag.content)
    })

    /** Beside a tag, how to step into it: the arrows alone step over it. */
    const tagHint = computed(() => {
        if (!hasFocus.value || caretProblem.value !== null) {
            return null
        }
        const hintFor = (action: 'enterTagBefore' | 'enterTagAfter') => {
            const keys = firstKeysOf(options.shortcuts(), action, options.locale())

            return keys === '' ? options.messages().enterTagHintClick : options.messages().enterTagHint({ keys })
        }

        if (tagEndingAt(text.value, caret.value) !== null) {
            return hintFor('enterTagBefore')
        }
        return tagStartingAt(text.value, caret.value) === null ? null : hintFor('enterTagAfter')
    })

    function refreshCaret() {
        const state = field.read()

        if (state === null) {
            return
        }
        // The field holds the text as typed. The model catches up only once the parent has re-rendered.
        caret.value = state.start
        selectionEnd = state.end
        completion.value = state.start === state.end ? completionAt(state.value, state.start, options.vocabulary(), options.locale()) : null
        chosenIndex.value = 0
        void nextTick(placeCompletion)
    }

    /** The suggestions go under the caret, once the layer has drawn its marker. */
    function placeCompletion() {
        field.followScroll()
        const box = field.caretBox()

        if (box !== null) {
            completionPosition.value = { left: box.left, top: box.top + box.height + SUGGESTIONS_GAP }
        }
    }

    /** Keys that only move through the suggestions or close them leave the caret in place: they change nothing. */
    function keyReleased() {
        const state = field.read()

        if (state !== null && (state.start !== caret.value || state.end !== selectionEnd)) {
            refreshCaret()
        }
    }

    function input(value: string) {
        text.value = value
        refreshCaret()
    }

    function replaceRange(from: number, to: number, replacement: string) {
        field.replace(from, to, replacement)
        refreshCaret()
    }

    function moveCaret(position: number) {
        field.select(position, position)
        refreshCaret()
    }

    function accept(index: number) {
        const current = completion.value
        const item = current?.items[index]

        if (current === null || item === undefined) {
            return
        }
        const insert = item.insert.endsWith(']') && field.read()?.value[caret.value] === ']' ? item.insert.slice(0, -1) : item.insert

        replaceRange(current.from, caret.value, insert)
    }

    function insertTemplate(template: string) {
        isMenuOpen.value = false
        const state = field.read()

        if (state === null) {
            return
        }
        const caretIndex = template.indexOf('|')

        replaceRange(state.start, state.end, template.replace('|', ''))

        if (caretIndex !== -1) {
            moveCaret(state.start + caretIndex)
        }
    }

    /** The keys that move through the open suggestions, choose one or close them. */
    function suggestionKey(keys: PressedKeys): KeyUse | null {
        const current = completion.value

        if (current === null) {
            return null
        }

        if (keys.key === 'ArrowDown' || keys.key === 'ArrowUp') {
            const step = keys.key === 'ArrowDown' ? 1 : -1

            chosenIndex.value = (chosenIndex.value + step + current.items.length) % current.items.length
            return 'used'
        }

        if ((keys.key === 'Enter' && !keys.ctrlKey && !keys.metaKey) || keys.key === 'Tab') {
            accept(chosenIndex.value)
            return 'used'
        }

        if (keys.key === 'Escape') {
            completion.value = null
            return 'usedHere'
        }
        return null
    }

    /** The shortcuts of the page editor: into the tag beside the caret, saving and cancelling. */
    function shortcutKey(keys: PressedKeys): KeyUse | null {
        const action = actionFor(options.shortcuts(), keys, 'Editing a page')
        const state = field.read()

        if ((action === 'enterTagBefore' || action === 'enterTagAfter') && state !== null && state.start === state.end) {
            const tag = action === 'enterTagBefore' ? tagEndingAt(state.value, state.start) : tagStartingAt(state.value, state.start)

            if (tag !== null) {
                // Into the tag, at the end of what it says: `[transition: black|]`.
                moveCaret(tag.end - 1)
                return 'used'
            }
        }

        if (action === 'save') {
            options.submit()
            return 'used'
        }

        if (action === 'cancel') {
            options.cancel()
            return 'used'
        }
        return null
    }

    /** Backspace and Delete remove the tag beside the caret whole; the arrows step over it. */
    function chipKey(keys: PressedKeys): KeyUse | null {
        const chipKeyUse = Object.hasOwn(CHIP_KEYS, keys.key) ? CHIP_KEYS[keys.key] : undefined
        const state = field.read()

        if (chipKeyUse === undefined || state === null || state.start !== state.end) {
            return null
        }

        if (chipKeyUse.action === 'stepOver' && (keys.shiftKey || keys.altKey)) {
            return null
        }
        const tag = chipKeyUse.side === 'before' ? tagEndingAt(state.value, state.start) : tagStartingAt(state.value, state.start)

        if (tag === null) {
            return null
        }

        if (chipKeyUse.action === 'remove') {
            replaceRange(tag.start, tag.end, '')
        } else {
            moveCaret(chipKeyUse.side === 'before' ? tag.start : tag.end)
        }
        return 'used'
    }

    function pressKey(keys: PressedKeys): KeyUse {
        return suggestionKey(keys) ?? shortcutKey(keys) ?? chipKey(keys) ?? 'unused'
    }

    function focus() {
        hasFocus.value = true
        refreshCaret()
    }

    function blur() {
        hasFocus.value = false
        completion.value = null
    }

    function toggleMenu() {
        isMenuOpen.value = !isMenuOpen.value
    }

    return {
        hasFocus,
        completion,
        chosenIndex,
        isMenuOpen,
        completionPosition: readonly(completionPosition),
        pieces,
        caretProblem,
        tagHint,
        refreshCaret,
        keyReleased,
        input,
        accept,
        insertTemplate,
        pressKey,
        focus,
        blur,
        toggleMenu,
        followScroll: field.followScroll,
    }
}
