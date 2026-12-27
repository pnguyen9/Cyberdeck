import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { useDetailsTab } from '../../src/projects/useDetailsTab'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-16T12:00:00.000Z'

/** A file as the page hands it over, holding one byte. */
const picked = (name: string, type: string) => ({ name, type, arrayBuffer: () => Promise.resolve(new Uint8Array([1]).buffer) })

/** The details tab over a new project held in memory. */
async function detailsTabOver() {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)
    const model = createProjectModel(open, error => String(error))
    const detailsTab = inScope(() => useDetailsTab({ ...model, messages: () => messagesIn('en').details, locale: () => 'en' }))

    return { detailsTab, model, memory }
}

/** Lets the project's writes and the next tick go by. */
async function settle() {
    for (let round = 0; round < 5; round++) {
        await nextTick()
        await Promise.resolve()
    }
}

describe('details tab', () => {
    it('saves a field once it is left, and only when it changed', async () => {
        const { detailsTab, model } = await detailsTabOver()

        detailsTab.save('description')
        await settle()
        expect(model.message.value).toBeNull()
        detailsTab.description.value = 'A letter arrives.'
        detailsTab.credits.value = 'Written by Marie.'
        detailsTab.save('description')
        await settle()
        expect(model.project.value.details.description).toBe('A letter arrives.')
        expect(model.project.value.details.credits).toBe('')
        expect(model.message.value).toBe('Saved.')
        detailsTab.save('credits')
        await settle()
        expect(model.project.value.details.credits).toBe('Written by Marie.')
    })

    it('writes the game’s name and description in the language the story is shown in, when it is not its first', async () => {
        const { detailsTab, model } = await detailsTabOver()

        expect(detailsTab.isTranslation.value).toBe(false)
        await model.act(() => model.open.showLanguage('fr'))
        await settle()
        expect(detailsTab.isTranslation.value).toBe(true)
        expect(detailsTab.labels.value.name).toContain('Name in French')
        detailsTab.nameInLanguage.value = ' La Lettre '
        detailsTab.save('name')
        await settle()
        detailsTab.descriptionInLanguage.value = 'Une lettre arrive.'
        detailsTab.save('descriptionIn')
        await settle()
        expect(model.project.value.details.inLanguages).toEqual({ fr: { name: 'La Lettre', description: 'Une lettre arrive.' } })
        detailsTab.nameInLanguage.value = ''
        detailsTab.save('name')
        detailsTab.descriptionInLanguage.value = ''
        await settle()
        detailsTab.save('descriptionIn')
        await settle()
        expect(model.project.value.details.inLanguages).toBeUndefined()
        await model.act(() => model.open.showLanguage('en'))
        await settle()
        expect([detailsTab.isTranslation.value, detailsTab.nameInLanguage.value]).toEqual([false, ''])
    })

    it('shows the cover chosen, and none once removed', async () => {
        const { detailsTab, model } = await detailsTabOver()

        expect(detailsTab.coverUrl.value).toBeNull()
        await detailsTab.chooseCover([])
        expect(model.project.value.details.coverAssetId).toBeNull()
        await detailsTab.chooseCover([picked('cover.png', 'image/png'), picked('other.png', 'image/png')])
        await settle()
        const coverAssetId = model.project.value.details.coverAssetId

        expect(coverAssetId).not.toBeNull()
        expect(detailsTab.coverUrl.value).toBe(`memory:${model.open.project.id}/${String(coverAssetId)}`)
        expect(model.message.value).toBe('The cover was changed.')
        await detailsTab.removeCover()
        await settle()
        expect(model.project.value.details.coverAssetId).toBeNull()
        expect(detailsTab.coverUrl.value).toBeNull()
        expect(model.message.value).toBe('The cover was removed.')
    })

    it('draws a cover that cannot be read as none, never the one before, still offering to remove it', async () => {
        const { detailsTab, model, memory } = await detailsTabOver()

        await detailsTab.chooseCover([picked('cover.png', 'image/png')])
        await settle()
        expect(detailsTab.coverUrl.value).not.toBeNull()
        memory.store.assetUrl = () => Promise.reject(new Error('unreadable'))
        await detailsTab.chooseCover([picked('other.png', 'image/png')])
        await settle()
        expect(model.message.value).toBe('The cover was changed.')
        expect(detailsTab.coverUrl.value).toBeNull()
        expect(detailsTab.hasCover.value).toBe(true)
    })

    it('tells when the library would cut the cover drawn, until another cover is shown', async () => {
        const { detailsTab } = await detailsTabOver()

        detailsTab.measureCover(1600, 900)
        expect(detailsTab.cutCover.value).toBeNull()
        detailsTab.measureCover(800, 800)
        expect(detailsTab.cutCover.value).toEqual({ width: 800, height: 800 })
        await detailsTab.chooseCover([picked('cover.png', 'image/png')])
        await settle()
        expect(detailsTab.cutCover.value).toBeNull()
    })

    it('tells when the cover drawn is very large, until another is shown, but not of an SVG', async () => {
        const { detailsTab } = await detailsTabOver()

        await detailsTab.chooseCover([picked('cover.png', 'image/png')])
        await settle()
        detailsTab.measureCover(1600, 900)
        expect(detailsTab.heavyCover.value).toBeNull()
        detailsTab.measureCover(6400, 3600)
        expect(detailsTab.heavyCover.value).toEqual({ width: 6400, height: 3600 })
        await detailsTab.chooseCover([picked('cover.svg', 'image/svg+xml')])
        await settle()
        expect(detailsTab.heavyCover.value).toBeNull()
        detailsTab.measureCover(6400, 3600)
        expect(detailsTab.heavyCover.value).toBeNull()
    })
})
