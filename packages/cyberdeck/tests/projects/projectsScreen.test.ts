import { previewImport, required } from '@cyberdeck/core'
import type { Locale, SampleIndexEntry } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { createNewProject, listProjects, OpenProject } from '../../src/projects/session/openProject'
import { useProjectsScreen } from '../../src/projects/useProjectsScreen'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-09T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const SAMPLE: SampleIndexEntry = {
    id: 'letter',
    name: 'The Letter',
    description: '',
    inLanguages: { fr: { name: 'La Lettre', description: 'Une lettre.' } },
    hash: 'abc',
    script: 'letter.js',
    cover: null,
}

/** A game of one chapter, as a sample's archive holds it. */
async function letterGame() {
    const memory = memoryProjectStore()
    const environment = { createId: () => 'game-id', now: () => NOW }
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport('# One\nHello.', open.project, layout), { type: 'newChapters' }, 'letter.txt')
    return { game: await open.exportGame('1.0', open.project.chapterOrder, new Date(NOW)), backup: await open.backup(new Date(NOW)) }
}

/** The projects screen over projects held in memory, with what it asked of the editor, the saves and the screen. */
function projectsScreenOver(options: { loadSample?: () => Promise<Uint8Array<ArrayBuffer>>; isHosted?: boolean } = {}) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const asked: string[] = []
    /** The editor's language, which the screen's words follow. */
    const editorLocale = ref<Locale>('en')
    const screen = inScope(() => useProjectsScreen({
        store: memory.store,
        environment,
        samples: [SAMPLE],
        previewSaves: {
            eraseGame: (gameId, erased) => {
                asked.push(`erase:${gameId}:${String(erased.saves)}:${String(erased.progress)}`)
                return Promise.resolve()
            },
            eraseAll: () => {
                asked.push('erase all')
                return Promise.resolve()
            },
        },
        loadSample: options.loadSample ?? (() => Promise.reject(new Error('offline'))),
        about: { howItRuns: options.isHosted === true ? 'web' : 'files', recheckNewVersion: () => asked.push('recheck') },
        locale: () => editorLocale.value,
        messages: () => messagesIn(editorLocale.value).projects,
        common: () => messagesIn(editorLocale.value).common,
        describeError: error => `${editorLocale.value === 'en' ? '' : `(${editorLocale.value}) `}${error instanceof Error ? error.message : String(error)}`,
        openProject: projectId => asked.push(`open:${projectId}`),
        screen: {
            focusOpenMine: () => asked.push('focus open mine'),
            focusSampleStart: sampleId => asked.push(`focus start:${sampleId}`),
        },
    }))

    return { screen, memory, asked, editorLocale }
}

describe('projects screen', () => {
    it('lists the projects with their chapters, languages and last change, and creates one to open', async () => {
        const { screen, memory, asked } = projectsScreenOver()

        await screen.load()
        expect(screen.isLoaded.value).toBe(true)
        expect(screen.rows.value).toEqual([])
        screen.newName.value = 'Rain'
        await screen.create()
        const [rain] = await listProjects(memory.store)

        expect(asked).toEqual([`open:${rain?.id ?? ''}`])
        await screen.load()
        expect(screen.rows.value.map(row => row.details)).toEqual([`0 chapters · English · changed ${new Date(NOW).toLocaleString('en', {
            dateStyle: 'medium',
            timeStyle: 'short',
        })}`])
    })

    it('asks before deleting a project, one question at a time, and says it was deleted', async () => {
        const { screen, memory } = projectsScreenOver()

        await createNewProject(memory.store, 'Rain', 'en', { createId: () => 'rain', now: () => NOW })
        await screen.load()
        const row = screen.rows.value[0]

        expect(row?.deleteQuestion).toBe('Delete Rain, its chapters and its files? Download a backup first if you may want it back.')
        screen.askErasePreviewData('rain')
        screen.askDelete('rain')
        expect([screen.deletingId.value, screen.erasingId.value]).toEqual(['rain', null])

        if (row !== undefined) {
            await screen.remove(row.project)
        }
        expect(screen.rows.value).toEqual([])
        expect(screen.message.value).toBe('Rain was deleted.')
    })

    it('words its messages again in the language the editor switches to', async () => {
        const { screen, memory, editorLocale } = projectsScreenOver({ isHosted: true })

        await createNewProject(memory.store, 'Rain', 'en', { createId: () => 'rain', now: () => NOW })
        await screen.load()
        const [rain] = screen.projects.value

        await screen.erasePreviewData(required(rain), { saves: true, progress: false })
        editorLocale.value = 'fr'
        expect(screen.message.value).toBe(messagesIn('fr').projects.previewDataErased.saves({ name: 'Rain' }))
        await screen.startFromSample(SAMPLE)
        expect(screen.sampleError.value?.text).toBe(messagesIn('fr').projects.sampleNotLoaded.online({ name: 'La Lettre' }))
        editorLocale.value = 'en'
        expect(screen.sampleError.value?.text).toBe(messagesIn('en').projects.sampleNotLoaded.online({ name: 'The Letter' }))
        memory.store.folder = { current: () => Promise.resolve('/old'), choose: () => Promise.reject(new Error('No access')) }
        await screen.chooseFolder()
        expect(screen.errorMessage.value).toBe('No access')
        editorLocale.value = 'fr'
        expect(screen.errorMessage.value).toBe('(fr) No access')
    })

    it('erases the previews of a project, or of all, and every project with them when asked', async () => {
        const { screen, memory, asked } = projectsScreenOver()

        await createNewProject(memory.store, 'Rain', 'en', { createId: () => 'rain', now: () => NOW })
        await screen.load()
        const project = screen.projects.value[0]

        if (project !== undefined) {
            await screen.erasePreviewData(project, { saves: true, progress: false })
        }
        expect(screen.message.value).toBe('The saves of the previews of Rain were erased.')
        screen.askEraseAll()
        expect(screen.eraseQuestion.value).toBe(messagesIn('en').projects.eraseQuestion.inBrowser)
        await screen.eraseAll(true)
        expect(asked).toEqual(['erase:rain:true:false', 'erase all'])
        expect(screen.isConfirmingErase.value).toBe(false)
        expect(screen.rows.value).toEqual([])
        expect(screen.message.value).toBe(messagesIn('en').projects.everythingErased)
    })

    it('restores a backup the author picked', async () => {
        const { backup } = await letterGame()
        const { screen } = projectsScreenOver()

        await screen.restore(new Blob([backup]))
        expect(screen.message.value).toBe('The Letter was restored.')
        expect(screen.rows.value.map(row => row.project.name)).toEqual(['The Letter'])
    })

    it('makes a new project from a sample, or asks first when a project has its name', async () => {
        const { game } = await letterGame()
        const { screen, memory, asked } = projectsScreenOver({ loadSample: () => Promise.resolve(game) })

        await screen.load()
        await screen.startFromSample(SAMPLE)
        expect(asked).toHaveLength(1)
        expect(screen.loadingSampleId.value).toBeNull()
        await screen.load()
        await screen.startFromSample(SAMPLE)
        expect(screen.clashing.value?.mine.name).toBe('The Letter')
        expect(asked.at(-1)).toBe('focus open mine')
        await screen.makeFreshCopy()
        expect((await listProjects(memory.store)).map(project => project.name).sort()).toEqual(['The Letter', 'The Letter (2)'])
        expect(asked).toHaveLength(3)
    })

    it('shows the samples in the editor\'s language, and names a project made from one after its English name', async () => {
        const { game } = await letterGame()
        const { screen, memory, editorLocale } = projectsScreenOver({ loadSample: () => Promise.resolve(game) })

        expect(screen.shelf.value.map(({ shown }) => [shown.name, shown.description])).toEqual([['The Letter', '']])
        editorLocale.value = 'fr'
        expect(screen.shelf.value.map(({ shown }) => [shown.name, shown.description])).toEqual([['La Lettre', 'Une lettre.']])
        await screen.load()
        await screen.startFromSample(required(screen.shelf.value[0]).sample)
        expect((await listProjects(memory.store)).map(project => project.name)).toEqual(['The Letter'])
    })

    it('gives the focus back to the sample when the question is put away', async () => {
        const { game } = await letterGame()
        const { screen, memory, asked } = projectsScreenOver({ loadSample: () => Promise.resolve(game) })

        await createNewProject(memory.store, 'The Letter', 'en', { createId: () => 'mine', now: () => NOW })
        await screen.load()
        await screen.startFromSample(SAMPLE)
        await screen.cancelClash()
        expect(screen.clashing.value).toBeNull()
        expect(asked.at(-1)).toBe('focus start:letter')
        await screen.startFromSample(SAMPLE)
        screen.openMine()
        expect(asked.at(-1)).toBe('open:mine')
    })

    it('says a sample could not be loaded, and on a host asks whether this page is out of date', async () => {
        const { screen, asked } = projectsScreenOver({ isHosted: true })

        expect(screen.sampleButtonLabel('letter')).toBe(messagesIn('en').projects.startFromSample)
        await screen.startFromSample(SAMPLE)
        expect(screen.sampleError.value).toEqual({ sampleId: 'letter', text: messagesIn('en').projects.sampleNotLoaded.online({ name: 'The Letter' }) })
        expect(asked).toEqual(['recheck'])
    })

    it('keeps the projects in the folder chosen, listing what it holds; does nothing when cancelled or with no folder to choose', async () => {
        const { screen, memory } = projectsScreenOver()
        const answers: (string | null)[] = [null, '/projects']

        await screen.chooseFolder()
        expect([screen.message.value, screen.errorMessage.value]).toEqual([null, null])
        memory.store.folder = {
            current: () => Promise.resolve('/old'),
            choose: async () => {
                const folder = answers.shift() ?? null

                if (folder !== null) {
                    await createNewProject(memory.store, 'Rain', 'en', { createId: () => 'rain', now: () => NOW })
                }
                return folder
            },
        }
        await screen.chooseFolder()
        expect([screen.message.value, screen.rows.value]).toEqual([null, []])
        await screen.chooseFolder()
        expect(screen.message.value).toBe('Projects are now kept in /projects.')
        expect(screen.rows.value.map(row => row.project.name)).toEqual(['Rain'])
        expect(screen.eraseQuestion.value).toBe(messagesIn('en').projects.eraseQuestion.inFolders)
        expect(screen.eraseQuestion.value).toContain('Their folders go to the trash')
    })

    it('says why the folder could not be chosen', async () => {
        const { screen, memory } = projectsScreenOver()

        memory.store.folder = { current: () => Promise.resolve('/old'), choose: () => Promise.reject(new Error('No access')) }
        await screen.chooseFolder()
        expect([screen.message.value, screen.errorMessage.value]).toEqual([null, 'No access'])
    })

    it('says why the projects could not be listed, still offering to choose another folder', async () => {
        const { screen, memory } = projectsScreenOver()

        memory.store.listProjects = () => Promise.reject(new Error('The projects could not be read'))
        memory.store.folder = { current: () => Promise.resolve('/old'), choose: () => Promise.resolve(null) }
        await screen.load()
        expect(screen.errorMessage.value).toBe('The projects could not be read')
        expect(screen.isLoaded.value).toBe(false)
        expect(screen.projectsFolder.value).toBe('/old')
    })
})
