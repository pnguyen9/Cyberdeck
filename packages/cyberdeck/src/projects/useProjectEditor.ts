import { languageNameOrCode, languagesOf } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { computed, nextTick, ref } from 'vue'
import type { EditorClock } from './editorSurroundings'
import type { EditorNavigation, EditorTab } from './session/editorNavigation'
import { formatSize, safeFileName, usePreparedDownload, type DownloadLinks } from './session/preparedDownload'
import type { ProjectModel } from './session/projectModel'
import type { ShortcutStore } from '../shortcuts/shortcutStore'
import { actionFor, type KeyPress, type ListenToKeys } from '../shortcuts/shortcuts'
import type { Messages } from '../i18n/messages'

/** The editor's header as drawn: where the keyboard's focus goes while the project is renamed. */
export interface ProjectHeaderScreen {
    /** Puts the focus in the name field, its text selected, to be typed over. */
    focusNameField: () => void
    /** Gives the focus back to the button that starts renaming. */
    focusRenameButton: () => void
}

/** The elements of the header the focus moves to, once the view has drawn them. */
export interface ProjectHeaderElements {
    nameField: () => HTMLInputElement | null
    renameButton: () => HTMLElement | null
}

/** Makes the header's screen over the view's elements. */
export type ProjectHeaderScreenFactory = (elements: ProjectHeaderElements) => ProjectHeaderScreen

/** Why a language is being picked: to add to the story, or to set right the one a story of one language is in. */
export type LanguagePurpose = 'add' | 'change'

export interface ProjectEditorDependencies
    extends Pick<ProjectModel, 'open' | 'project' | 'language' | 'everyText' | 'act'>, Pick<EditorNavigation, 'whenFree' | 'followShortcut'> {
    /** The date a backup is made on. */
    now: EditorClock
    downloadLinks: DownloadLinks
    locale: () => Locale
    messages: () => Pick<
        Messages['editor'],
        | 'backupFileName'
        | 'backupHelp'
        | 'languageToAdd'
        | 'languageOfStory'
        | 'addThisLanguage'
        | 'changeToThisLanguage'
        | 'addLanguageHelp'
        | 'changeLanguageHelp'
    >
    shortcuts: Pick<ShortcutStore, 'shortcuts' | 'isPanelOpen'>
    /** Hears the keys pressed anywhere on the page. */
    listenToKeys: ListenToKeys
    screen: ProjectHeaderScreen
}

/** The tab a project opens on: the import while it has no chapter, else the storyboard. */
export function startingTab(chapterCount: number): EditorTab {
    return chapterCount === 0 ? 'import' : 'storyboard'
}

/**
 * The editor's header: the story's languages, shown, added, changed or taken out, the project's
 * name, its backup, offered as a download, and the shortcuts of the whole project.
 */
export function useProjectEditor(dependencies: ProjectEditorDependencies) {
    const { open, project, language, everyText, act, whenFree, locale, messages, screen } = dependencies
    const backupDownload = usePreparedDownload(dependencies.downloadLinks)

    const pickingLanguage = ref<LanguagePurpose | null>(null)
    const languagePicked = ref('')
    /** The name being typed, or null while the project is not being renamed. */
    const renaming = ref<string | null>(null)

    const storyLanguages = computed(() => languagesOf(project.value).map(code => ({
        code,
        label: languageNameOrCode(code, locale()),
        isShown: code === language.value,
    })))
    /** A story of one language may say it is in another. */
    const canChangeLanguage = computed(() => storyLanguages.value.length === 1)
    /** A language added by mistake, with no text yet, can be taken out again. */
    const isShownLanguageEmpty = computed(() => language.value !== languagesOf(project.value)[0]
        && !everyText.value.some(text => text.language === language.value && text.hollow !== true))

    /** The words of the language being picked, which differ by why it is picked: null while none is. */
    const languageForm = computed(() => {
        const text = messages()

        switch (pickingLanguage.value) {
            case null:
                return null
            case 'add':
                return { label: text.languageToAdd, confirm: text.addThisLanguage, help: text.addLanguageHelp }
            case 'change':
                return { label: text.languageOfStory, confirm: text.changeToThisLanguage, help: text.changeLanguageHelp }
        }
    })
    /** What the backup offered holds, with its size: null while none is. */
    const backupHelp = computed(() => {
        const prepared = backupDownload.prepared.value

        return prepared === null ? null : messages().backupHelp({ size: formatSize(prepared.byteSize, locale()) })
    })

    /** Shows the story in another of its languages, or in a new one. Nothing unsaved is lost on the way. */
    function showLanguage(code: string) {
        pickingLanguage.value = null
        whenFree(() => void act(() => open.showLanguage(code)))
    }

    function startPicking(purpose: LanguagePurpose) {
        languagePicked.value = ''
        pickingLanguage.value = purpose
    }

    function cancelPicking() {
        pickingLanguage.value = null
    }

    function confirmLanguage() {
        const code = languagePicked.value

        if (code === '') {
            return
        }

        if (pickingLanguage.value === 'change') {
            pickingLanguage.value = null
            void act(() => open.changeLanguage(code))
        } else {
            showLanguage(code)
        }
    }

    function removeShownLanguage() {
        const code = language.value

        whenFree(() => void act(() => open.removeLanguage(code)))
    }

    /** Opens the name field, the focus in it, once it is drawn. */
    function startRenaming() {
        renaming.value = project.value.name
        void nextTick(screen.focusNameField)
    }

    /** Closes the name field, the focus back on Rename, once it is drawn again. */
    function stopRenaming() {
        renaming.value = null
        void nextTick(screen.focusRenameButton)
    }

    async function confirmRename() {
        const name = renaming.value

        if (name !== null && await act(() => open.rename(name))) {
            stopRenaming()
        }
    }

    async function backUp() {
        await act(async () =>
            backupDownload.offer(
                messages().backupFileName({ projectName: safeFileName(open.project.name, locale()) }),
                await open.backup(dependencies.now()),
            ))
    }

    /** Shortcuts of the whole project, which work while typing too: they all take Alt by default. */
    function pressKey(event: KeyPress) {
        const { shortcuts, isPanelOpen } = dependencies.shortcuts

        if (isPanelOpen.value || !event.altKey && !event.ctrlKey && !event.metaKey) {
            return
        }

        if (dependencies.followShortcut(actionFor(shortcuts.value, event, 'Everywhere'))) {
            event.preventDefault()
        }
    }

    dependencies.listenToKeys(pressKey)

    return {
        pickingLanguage,
        languagePicked,
        renaming,
        storyLanguages,
        canChangeLanguage,
        isShownLanguageEmpty,
        languageForm,
        backupDownload,
        backupHelp,
        showLanguage,
        startPicking,
        cancelPicking,
        confirmLanguage,
        removeShownLanguage,
        startRenaming,
        cancelRenaming: stopRenaming,
        confirmRename,
        backUp,
    }
}
