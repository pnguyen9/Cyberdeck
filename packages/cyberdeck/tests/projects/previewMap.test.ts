import { emptyProgress, exploreStory, type ProgressData, type ProgressPoint, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT } from '@cyberdeck/stage'
import { createFakeTimers, inScope, stopScopes, storyFromText } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { usePreviewMap } from '../../src/projects/usePreviewMap'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const story = storyFromText(['# One', 'Hello.', '- Left', '  Went left.', '- Right', '  Went right.'])
const everyPath = exploreStory(story, () => 0)
/** A save standing for the autosave or a point of the map: only where it comes from is compared. */
const save = (label: string) => ({ label }) as unknown as SaveData
/** The progress of a story played once: only how many points it has counts here. */
const played: ProgressData = { ...emptyProgress(story), points: [{ label: 'played' } as unknown as ProgressPoint] }

/** The preview and its map over saves in memory, with the progress the previews made, on timers driven by hand. */
function previewOver(played: ProgressData | null = null) {
    const timers = createFakeTimers()
    const autosave = save('autosave')
    const saves = {
        read: (gameId: string, slot: string) => Promise.resolve(gameId === story.project.id && slot === AUTOSAVE_SLOT ? autosave : null),
        readProgress: () => Promise.resolve(played),
    }
    const preview = inScope(() => usePreviewMap({ saves, scheduler: timers.scheduler, now: () => 0, messages: () => messagesIn('en').app }))

    return { preview, timers, autosave }
}

describe('the preview and its map', () => {
    it('previews, starts new games in a fresh player, and leaves', () => {
        const { preview } = previewOver()

        preview.preview(story, null)
        preview.startNewGame()
        preview.startNewGame()
        expect(preview.previewing.value).toEqual({ story, resumeFrom: null, newGame: 2 })
        preview.leavePreview()
        expect(preview.previewing.value).toBeNull()
    })

    it('explores every path when nothing was played yet, saying so meanwhile', async () => {
        const { preview, timers } = previewOver()

        preview.preview(story, null)
        await preview.showPreviewMap(story)
        expect(preview.previewing.value).toBeNull()
        expect(preview.switchLabel.value).toBe(messagesIn('en').app.exploring)
        expect(preview.previewMap.value?.everyPath).toBeNull()

        await timers.pass(30)
        expect(preview.previewMap.value?.everyPath).toEqual(everyPath)
        expect(preview.previewMap.value?.drawn).toEqual(everyPath.progress)
        expect(preview.switchLabel.value).toBe(messagesIn('en').app.showPlayed)
    })

    it('switches between the paths played and every path, exploring the story once', async () => {
        const { preview, timers } = previewOver(played)

        await preview.showPreviewMap(story)
        expect(preview.switchLabel.value).toBe(messagesIn('en').app.showEveryPath)
        expect(preview.previewMap.value?.drawn).toEqual(played)

        preview.switchPreviewMap()
        preview.switchPreviewMap()
        await timers.pass(30)
        expect(timers.waitingCount()).toBe(0)
        preview.switchPreviewMap()
        expect(preview.previewMap.value?.everyPath).toBeNull()
        preview.switchPreviewMap()
        expect(timers.waitingCount()).toBe(0)
        expect(preview.previewMap.value?.everyPath).toEqual(everyPath)
    })

    it('goes back to the preview\'s autosave, or previews from a point of the map', async () => {
        const { preview, timers, autosave } = previewOver(played)

        await preview.showPreviewMap(story)
        await preview.closePreviewMap()
        expect(preview.previewMap.value).toBeNull()
        expect(preview.previewing.value).toEqual({ story, resumeFrom: autosave })

        const point = save('point')

        await preview.showPreviewMap(story)
        preview.previewFromPoint(point)
        expect(preview.previewing.value).toEqual({ story, resumeFrom: point, fromMap: true })
        expect(timers.waitingCount()).toBe(0)
    })
})
