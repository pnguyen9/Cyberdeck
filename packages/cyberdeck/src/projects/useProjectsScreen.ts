import { languageNameOrCode, languagesOf, type Environment, type ProjectDocument } from '@cyberdeck/core'
import {
    isHosted,
    type ErasedData,
    type Locale,
    type SampleIndexEntry,
    type SampleLoader,
    type SaveStore,
    type useAboutApp,
} from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed, nextTick, onScopeDispose, ref, shallowRef } from 'vue'
import { createNewProject, createProjectFromGame, freshCopyName, listProjects, restoreBackup } from './session/openProject'
import { createOutcomeMessages } from './session/outcomeMessages'
import type { ProjectStore } from './session/projectStore'
import type { Messages } from '../i18n/messages'

/** The projects screen as drawn: the buttons the keyboard's focus goes back to. */
export interface ProjectsScreen {
    /** The button opening the author's own project, when a sample has its name. */
    focusOpenMine: () => void
    /** The button starting a project from the sample given. */
    focusSampleStart: (sampleId: string) => void
}

/** The buttons of the projects screen the focus goes back to, once the view has drawn them. */
export interface ProjectsScreenElements {
    openMine: () => HTMLElement | undefined
    sampleStart: (sampleId: string) => HTMLElement | undefined
}

/** Makes the projects screen over the view's elements. */
export type ProjectsScreenFactory = (elements: ProjectsScreenElements) => ProjectsScreen

export interface ProjectsScreenDependencies {
    store: ProjectStore
    environment: Environment
    previewSaves: Pick<SaveStore, 'eraseGame' | 'eraseAll'>
    loadSample: SampleLoader
    /** How the application runs, and its new version asked for again. Null without the About panel. */
    about: Pick<NonNullable<ReturnType<typeof useAboutApp>>, 'howItRuns' | 'recheckNewVersion'> | null
    locale: () => Locale
    messages: () => Messages['projects']
    common: () => Pick<Messages['common'], 'chapterCount'>
    describeError: (error: unknown) => string
    /** Opens the project in the editor. */
    openProject: (projectId: string) => void
    screen: ProjectsScreen
}

/** A project of the list: its chapters, languages and last change, and the question before deleting it. */
export interface ProjectRow {
    project: ProjectDocument
    details: string
    deleteQuestion: string
}

/**
 * The list of projects and what starts one: created empty, from a sample or from a backup; the
 * questions before deleting a project or erasing what Cyberdeck keeps; and the message saying how
 * the last of these went.
 */

/** Which of a game's preview data was erased, as the message saying so names it. */
function erasedPart(erased: ErasedData): 'both' | 'saves' | 'progress' {
    if (erased.saves && erased.progress) return 'both'
    return erased.saves ? 'saves' : 'progress'
}
export function useProjectsScreen(dependencies: ProjectsScreenDependencies) {
    const { store, environment, previewSaves, loadSample, about, locale, messages, common, describeError, screen } = dependencies

    const projects = shallowRef<ProjectDocument[]>([])
    const isLoaded = ref(false)
    const newName = ref('')
    const deletingId = ref<string | null>(null)
    /** The project whose previews' data the author is erasing, waiting to be told what. */
    const erasingId = ref<string | null>(null)
    /** Erasing what Cyberdeck keeps waits for the author to say what. */
    const isConfirmingErase = ref(false)
    /** Where the projects are, on the desktop. Null in the browser, which keeps them itself. */
    const projectsFolder = ref<string | null>(null)
    const outcome = createOutcomeMessages(describeError)
    /** The sample being loaded or copied, whose button waits. */
    const loadingSampleId = ref<string | null>(null)
    /** The sample whose name a project has already, with its archive loaded, waiting for the author to say what to do. */
    const clashing = ref<{ sample: SampleIndexEntry; archive: Uint8Array<ArrayBuffer>; mine: ProjectDocument } | null>(null)
    /** The sample that could not be loaded, said by its card; on a host, the page may be out of date. */
    const sampleNotLoaded = shallowRef<{ sample: SampleIndexEntry; isOnHost: boolean } | null>(null)
    /** What went wrong with a sample, said by its card. */
    const sampleError = computed(() => {
        if (sampleNotLoaded.value === null) {
            return null
        }
        const { sample, isOnHost } = sampleNotLoaded.value
        const notLoaded = isOnHost ? messages().sampleNotLoaded.online : messages().sampleNotLoaded.offline

        return { sampleId: sample.id, text: notLoaded({ name: sample.name }) }
    })

    const formatDate = (date: string) => new Date(date).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })
    const rows = computed(() => projects.value.map((project): ProjectRow => {
        const languages = languagesOf(project).map(code => languageNameOrCode(code, locale()))
        const details = [
            common().chapterCount({ count: project.chapterOrder.length }),
            listText(languages, locale()),
            messages().changedOn({ date: formatDate(project.updatedAt) }),
        ].join(' · ')
        const deleteQuestion = projectsFolder.value === null
            ? messages().confirmDelete({ name: project.name })
            : messages().confirmDeleteFolder({ name: project.name })

        return { project, details, deleteQuestion }
    }))
    const eraseQuestion = computed(() => projectsFolder.value === null ? messages().eraseQuestion.inBrowser : messages().eraseQuestion.inFolders)
    const sampleButtonLabel = (sampleId: string) => loadingSampleId.value === sampleId ? messages().loadingSample : messages().startFromSample

    /** Counts what the author started: a sample that finishes loading after another start, or after leaving, opens nothing. */
    let latestStart = 0
    let isGone = false

    onScopeDispose(() => {
        isGone = true
    })

    /** The folder is read first, so that a list which cannot be read still offers to choose another. */
    async function refresh() {
        projectsFolder.value = await store.folder?.current() ?? null
        projects.value = await listProjects(store)
        isLoaded.value = true
    }

    async function attempt(change: () => Promise<void>) {
        outcome.clear()

        try {
            await change()
        } catch (error) {
            outcome.fail(error)
        }
    }

    /** Lists the projects when the screen opens, saying why when they cannot be read. */
    function load() {
        return attempt(refresh)
    }

    function open(projectId: string) {
        latestStart += 1
        dependencies.openProject(projectId)
    }

    function chooseFolder() {
        return attempt(async () => {
            const folder = await store.folder?.choose(locale())

            if (folder != null) {
                await refresh()
                outcome.tell(() => messages().folderChanged({ folder }))
            }
        })
    }

    function create() {
        return attempt(async () => {
            // The language of the first text imported becomes the story's. Until then, it is the editor's.
            const project = await createNewProject(store, newName.value, locale(), environment)

            open(project.id)
        })
    }

    async function makeProject(start: number, archive: Uint8Array<ArrayBuffer>, name: string) {
        const project = await createProjectFromGame(store, archive, name, environment)

        if (start === latestStart && !isGone) {
            dependencies.openProject(project.id)
        }
    }

    /** Says the sample could not be loaded, and on a host, asks it whether this page is out of date. */
    function sayNotLoaded(sample: SampleIndexEntry) {
        const isOnHost = about !== null && isHosted(about.howItRuns)

        sampleNotLoaded.value = { sample, isOnHost }

        if (isOnHost) {
            // This page may be an older release, kept on the device, whose sample the host no longer has.
            about.recheckNewVersion()
        }
    }

    /** Always a new project: if one has the sample's name, the author is asked, never replaced or merged into. */
    async function startFromSample(sample: SampleIndexEntry) {
        const start = ++latestStart

        outcome.clear()
        sampleNotLoaded.value = null
        clashing.value = null
        loadingSampleId.value = sample.id

        try {
            let archive: Uint8Array<ArrayBuffer>

            try {
                archive = await loadSample(sample)
            } catch {
                sayNotLoaded(sample)
                return
            }

            if (start !== latestStart || isGone) {
                return
            }
            const mine = projects.value.find(project => project.name === sample.name)

            if (mine === undefined) {
                await makeProject(start, archive, sample.name)
                return
            }
            clashing.value = { sample, archive, mine }
            await nextTick()
            screen.focusOpenMine()
        } catch (error) {
            outcome.fail(error)
        } finally {
            if (!isGone) {
                loadingSampleId.value = null
            }
        }
    }

    async function makeFreshCopy() {
        const asked = clashing.value

        if (asked === null || loadingSampleId.value !== null) {
            return
        }
        const start = ++latestStart

        clashing.value = null
        loadingSampleId.value = asked.sample.id

        try {
            await makeProject(start, asked.archive, freshCopyName(asked.sample.name, projects.value.map(project => project.name)))
        } catch (error) {
            outcome.fail(error)
        } finally {
            if (!isGone) {
                loadingSampleId.value = null
            }
        }
    }

    function openMine() {
        if (clashing.value !== null) {
            open(clashing.value.mine.id)
        }
    }

    async function cancelClash() {
        const sampleId = clashing.value?.sample.id

        clashing.value = null
        await nextTick()

        if (sampleId !== undefined) {
            screen.focusSampleStart(sampleId)
        }
    }

    /** Restores the backup, or the game exported, the author picked. */
    function restore(file: Blob | undefined) {
        if (file === undefined) {
            return
        }
        return attempt(async () => {
            const restored = await restoreBackup(store, new Uint8Array(await file.arrayBuffer()))

            await refresh()
            outcome.tell(() => restored.fromGame
                ? messages().openedFromGame({ name: restored.project.name, chaptersLeftOut: restored.chaptersLeftOut })
                : messages().restored({ name: restored.project.name }))
        })
    }

    function askDelete(projectId: string) {
        deletingId.value = projectId
        erasingId.value = null
    }

    function cancelDelete() {
        deletingId.value = null
    }

    function remove(project: ProjectDocument) {
        return attempt(async () => {
            await store.deleteProject(project.id)
            deletingId.value = null
            await refresh()
            outcome.tell(() => messages().deleted({ name: project.name }))
        })
    }

    function askErasePreviewData(projectId: string) {
        erasingId.value = projectId
        deletingId.value = null
    }

    function cancelErasePreviewData() {
        erasingId.value = null
    }

    function erasePreviewData(project: ProjectDocument, erased: ErasedData) {
        const part = erasedPart(erased)

        erasingId.value = null
        return attempt(async () => {
            await previewSaves.eraseGame(project.id, erased)
            outcome.tell(() => messages().previewDataErased[part]({ name: project.name }))
        })
    }

    function askEraseAll() {
        isConfirmingErase.value = true
    }

    function cancelEraseAll() {
        isConfirmingErase.value = false
    }

    function eraseAll(withProjects: boolean) {
        isConfirmingErase.value = false
        return attempt(async () => {
            await previewSaves.eraseAll()

            if (withProjects) {
                for (const project of projects.value) {
                    await store.deleteProject(project.id)
                }
                await refresh()
            }
            outcome.tell(() => withProjects ? messages().everythingErased : messages().previewsErased)
        })
    }

    return {
        projects,
        rows,
        isLoaded,
        newName,
        deletingId,
        erasingId,
        isConfirmingErase,
        projectsFolder,
        message: outcome.message,
        errorMessage: outcome.errorMessage,
        loadingSampleId,
        clashing,
        sampleError,
        eraseQuestion,
        sampleButtonLabel,
        load,
        open,
        chooseFolder,
        create,
        startFromSample,
        makeFreshCopy,
        openMine,
        cancelClash,
        restore,
        askDelete,
        cancelDelete,
        remove,
        askErasePreviewData,
        cancelErasePreviewData,
        erasePreviewData,
        askEraseAll,
        cancelEraseAll,
        eraseAll,
    }
}
