import { cleanName, picturesNamedByValue, renameProblem, type RenamedEntry, type RenameProblem, type ValuePicture } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed, nextTick, ref } from 'vue'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'

export interface EntryRenamingDependencies extends Pick<ProjectModel, 'open' | 'project' | 'documents' | 'act'> {
    locale: () => Locale
    messages: () => Messages['index']
    /** Puts the keyboard in the field of the new name, once it is drawn. */
    focusRenameField: () => void
}

/** The renaming the author is writing: of what, from which name, to what, and why it was refused. */
interface Draft {
    entry: RenamedEntry
    from: string
    /** The pictures and cards found by a value's name, which keep theirs. */
    pictures: readonly ValuePicture[]
    name: string
    problem: RenameProblem | null
}

/** Whether two entries are the same: a counter, a decision, or a value of a decision. */
export function isSameEntry(first: RenamedEntry, second: RenamedEntry): boolean {
    return first.kind === second.kind && first.id === second.id
}

/**
 * Renaming a counter, a decision or a value from the Index: one at a time, in a field under its entry. A name refused
 * says why and stays to be set right; the last renaming can be undone from here.
 */
export function useEntryRenaming(dependencies: EntryRenamingDependencies) {
    const { open, project, documents, act, locale, messages, focusRenameField } = dependencies
    const draft = ref<Draft | null>(null)

    function problemText(problem: RenameProblem, name: string): string {
        switch (problem.code) {
            case 'empty':
                return messages().renameEmpty
            case 'invalid':
                return messages().renameInvalid({ name })
            case 'taken':
                return messages().renameTaken({ name, holder: problem.holder })
            case 'formerlyTaken':
                return messages().renameFormerlyTaken({ name, current: problem.currentName })
        }
    }

    /** The pictures a value's renaming leaves named as they are, which the story stops finding by it. */
    function picturesNote(pictures: readonly ValuePicture[]): string | null {
        const names = pictures.map(picture => picture.kind === 'expression'
            ? messages().pictureOfCharacter({ picture: picture.name, character: picture.character })
            : picture.name)

        return names.length === 0 ? null : messages().renameKeepsPictures({ count: names.length, pictures: listText(names, locale()) })
    }

    /** What the field shows: the entry renamed, the name written, why it was refused, and the pictures that keep their names. */
    const renaming = computed(() => draft.value === null ? null : {
        entry: draft.value.entry,
        name: draft.value.name,
        label: messages().newNameOf({ name: draft.value.from }),
        problemText: draft.value.problem === null ? null : problemText(draft.value.problem, cleanName(draft.value.name)),
        picturesNote: picturesNote(draft.value.pictures),
    })

    /** The renaming the next undo puts back, read again with each change stored, which replaces the project shown. */
    const lastRenaming = computed(() => project.value === open.project ? open.lastRenaming : null)
    const undoText = computed(() => lastRenaming.value === null ? null : messages().undoRenaming(lastRenaming.value))

    function startRenaming(entry: RenamedEntry, from: string) {
        const pictures = entry.kind === 'value' ? picturesNamedByValue(project.value, documents.value, entry.decisionId, entry.id) : []

        draft.value = { entry, from, pictures, name: from, problem: null }
        void nextTick(focusRenameField)
    }

    function writeName(name: string) {
        if (draft.value !== null) {
            draft.value = { ...draft.value, name, problem: null }
        }
    }

    function cancelRenaming() {
        draft.value = null
    }

    /** Renames the entry, or says why the name is refused. The name it bears, written alike, changes nothing. */
    async function confirmRenaming() {
        const written = draft.value

        if (written === null) {
            return
        }

        const to = cleanName(written.name)

        if (to === written.from) {
            draft.value = null
            return
        }
        const problem = renameProblem(project.value, written.entry, written.name)

        if (problem !== null) {
            draft.value = { ...written, problem }
            return
        }

        if (await act(() => open.renameEntry(written.entry, to), () => messages().renamed({ from: written.from, to }))) {
            draft.value = null
        }
    }

    async function undoRenaming() {
        const undone = lastRenaming.value

        if (undone !== null) {
            await act(() => open.undo(), () => messages().renamingUndone({ name: undone.from }))
        }
    }

    return {
        renaming,
        undoText,
        startRenaming,
        writeName,
        cancelRenaming,
        confirmRenaming,
        undoRenaming,
    }
}
