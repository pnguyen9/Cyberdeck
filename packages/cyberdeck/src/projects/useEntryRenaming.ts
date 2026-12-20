import { cleanName, renameProblem, type RenamedEntry, type RenameProblem } from '@cyberdeck/core'
import { computed, nextTick, ref } from 'vue'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'

export interface EntryRenamingDependencies extends Pick<ProjectModel, 'open' | 'project' | 'act'> {
    messages: () => Messages['index']
    /** Puts the keyboard in the field of the new name, once it is drawn. */
    focusRenameField: () => void
}

/** The renaming the author is writing: of what, from which name, to what, and why it was refused. */
interface Draft {
    entry: RenamedEntry
    from: string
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
    const { open, project, act, messages, focusRenameField } = dependencies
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

    /** What the field shows: the entry renamed, the name written, and why it was refused. */
    const renaming = computed(() => draft.value === null ? null : {
        entry: draft.value.entry,
        name: draft.value.name,
        label: messages().newNameOf({ name: draft.value.from }),
        problemText: draft.value.problem === null ? null : problemText(draft.value.problem, cleanName(draft.value.name)),
    })

    /** The renaming the next undo puts back, read again with each change stored, which replaces the project shown. */
    const lastRenaming = computed(() => project.value === open.project ? open.lastRenaming : null)
    const undoText = computed(() => lastRenaming.value === null ? null : messages().undoRenaming(lastRenaming.value))

    function startRenaming(entry: RenamedEntry, from: string) {
        draft.value = { entry, from, name: from, problem: null }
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
