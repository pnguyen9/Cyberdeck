import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { useOpenedProject } from '../../src/projects/useOpenedProject'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'

afterEach(stopScopes)

const environment = { createId: () => 'id-1', now: () => '2026-12-10T12:00:00.000Z' }

describe('a project being opened', () => {
    it('gives the project once open, and no failure', async () => {
        const memory = memoryProjectStore()
        const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
        const opened = inScope(() => useOpenedProject({
            open: () => OpenProject.open(memory.store, created.id, environment),
            failureMessage: error => String(error),
        }))

        expect(opened.open.value).toBeNull()
        await opened.opening
        expect(opened.open.value?.project.name).toBe('The Letter')
        expect(opened.errorMessage.value).toBeNull()
    })

    it('says why the project could not be opened, in the words of the moment', async () => {
        const language = ref('en')
        const opened = inScope(() => useOpenedProject({
            open: () => Promise.reject(new Error('gone')),
            failureMessage: error => `${language.value}: ${(error as Error).message}`,
        }))

        expect(opened.errorMessage.value).toBeNull()
        await opened.opening
        expect(opened.open.value).toBeNull()
        expect(opened.errorMessage.value).toBe('en: gone')
        language.value = 'fr'
        expect(opened.errorMessage.value).toBe('fr: gone')
    })
})
