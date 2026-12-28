import { afterEach, describe, expect, it } from 'vitest'
import { computed } from 'vue'
import { StoryRuntime, type PlayableStory, type SaveData } from '@cyberdeck/core'
import { messagesIn } from '../src/i18n/messages'
import { AUTOSAVE_SLOT } from '../src/shared/saveSlots'
import type { SaveStore } from '../src/shared/saveStore'
import { createStorageSaveStore } from '../src/platform/storageSaveStore'
import { usePanels } from '../src/player/usePanels'
import { useProgress } from '../src/player/useProgress'
import { SAVE_FILE_KEPT_MILLISECONDS, saveFileName, useSaves } from '../src/player/useSaves'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { memoryStorage } from './memoryStorage'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)

const NOW = new Date(2026, 11, 9, 8, 5)
const PICTURE = 'data:image/jpeg;base64,AAAA'
const STORY = [
    'Hello.',
    '[choice: Door]',
    '> Left = Left',
    '> Right = Right',
    'After.',
    '[choice: Path]',
    '> Up = Up',
    '> Down = Down',
    'Done.',
]

/** A save store kept in memory, as the browser's storage keeps it. */
function memoryStore(): SaveStore {
    const storage = memoryStorage()

    return createStorageSaveStore(() => storage, 'test:')
}

/** The runtime and the progress over a story, kept in a store held in memory. */
function progressOver(story: PlayableStory = storyFromText(STORY), store: SaveStore = memoryStore()) {
    const runtime = new StoryRuntime(story)
    const progress = inScope(() => useProgress({
        runtime,
        story: () => story,
        saveStore: () => store,
        now: () => NOW,
        isMissingChapters: () => false,
    }))

    /** Runs a runtime action and records the step it reaches, as the player does after each one. */
    function move(action: () => void) {
        action()
        progress.recordStep()
    }
    const optionId = (index: number) => {
        const step = runtime.snapshot.step

        if (step.type !== 'choice') {
            throw new Error('No choice shown')
        }
        return step.choice.options[index]?.id ?? ''
    }

    /** Picks an option as the player does: the map learns of it, then the story moves on. */
    function pick(index: number) {
        const picked = optionId(index)

        progress.recordChoosing(picked, true)
        move(() => runtime.choose(picked))
    }
    return { story, runtime, progress, store, move, pick }
}

describe('progress', () => {
    it('reads what the profile kept, and keeps the empty progress where there is none', async () => {
        const empty = progressOver()

        await empty.progress.load()
        expect(empty.progress.progress.value.readPageIds).toEqual([])
        const kept = progressOver()

        await kept.store.writeProgress(kept.story.project.id, { ...kept.progress.progress.value, readPageIds: ['read'] })
        await kept.progress.load()
        expect(kept.progress.progress.value.readPageIds).toEqual(['read'])
    })

    it('refuses to load a progress the store cannot read, and writes none over it', async () => {
        const store = memoryStore()
        const written: unknown[] = []
        const failing: SaveStore = {
            ...store,
            readProgress: () => Promise.reject(new Error('progress not read')),
            writeProgress: (_gameId, progress) => {
                written.push(progress)
                return Promise.resolve(true)
            },
        }
        const { progress, runtime, move } = progressOver(storyFromText(STORY), failing)

        await expect(progress.load()).rejects.toThrow('progress not read')
        move(() => runtime.start(0))
        progress.notePlayedNow()
        await progress.writing()
        expect(written).toEqual([])
    })

    it('notes the pages read, and whether the page shown had been', async () => {
        const first = progressOver()

        first.move(() => first.runtime.start(0))
        expect(first.progress.wasPageRead()).toBe(false)
        await first.progress.writing()
        const again = progressOver(first.story, first.store)

        await again.progress.load()
        again.move(() => again.runtime.start(0))
        expect(again.progress.wasPageRead()).toBe(true)
    })

    it('keeps the illustration a page shows, for the gallery', async () => {
        const { runtime, progress, store, story, move } = progressOver(storyFromText(['[illustration: Sunrise]', 'Dawn.']))

        move(() => runtime.start(0))
        const illustrationId = runtime.snapshot.stage.illustrationId

        expect(illustrationId).not.toBeNull()
        await progress.writing()
        expect((await store.readProgress(story.project.id))?.illustrationIds).toEqual([illustrationId])
    })

    it('links the option picked to the next choice it leads to, and writes each change', async () => {
        const { runtime, progress, store, story, move, pick } = progressOver()

        move(() => runtime.start(0))
        move(() => runtime.next())
        pick(0)
        move(() => runtime.next())
        const points = progress.progress.value.points

        expect(points.map(point => point.reachedAt)).toEqual([NOW.toISOString(), NOW.toISOString()])
        expect(points[0]?.taken).toEqual([{ optionId: expect.any(String) as unknown, next: { type: 'point', key: points[1]?.key } }])
        expect(progress.progress.value.lastPlayedAt).toBe(NOW.toISOString())
        await progress.writing()
        expect(await store.readProgress(story.project.id)).toEqual(progress.progress.value)
    })

    it('forgets the option waiting once going back undoes it', () => {
        const { runtime, progress, move, pick } = progressOver()

        move(() => runtime.start(0))
        move(() => runtime.next())
        pick(1)
        expect(progress.pendingOption()).not.toBeNull()
        progress.forgetPendingIfUndone()
        expect(progress.pendingOption()).not.toBeNull()
        runtime.back()
        progress.forgetPendingIfUndone()
        expect(progress.pendingOption()).toBeNull()
    })

    it('notes when the player last played', () => {
        const { progress } = progressOver()

        progress.notePlayedNow()
        expect(progress.progress.value.lastPlayedAt).toBe(NOW.toISOString())
    })
})

/** A save store that refuses every write, as a full storage does. */
function refusingStore(): SaveStore {
    const store = memoryStore()

    return { ...store, write: () => Promise.resolve(false) }
}

function savesOver(options: { store?: SaveStore; isLocked?: boolean } = {}) {
    const store = options.store ?? memoryStore()
    const { story, runtime, progress, move, pick } = progressOver(storyFromText(STORY), store)
    const timers = createFakeTimers()
    const panels = usePanels()
    const { openPanel } = panels
    const notices: string[] = []
    const given: string[] = []
    const files = { made: [] as string[], freed: [] as string[] }
    const stop: { reason: string | null } = { reason: null }
    const saves = inScope(() => useSaves({
        runtime,
        story: () => story,
        saveStore: () => store,
        now: () => NOW,
        scheduler: timers.scheduler,
        newSeed: () => 0,
        files: {
            urlOf: json => {
                files.made.push(json)
                return `file:${String(files.made.length)}`
            },
            free: url => files.freed.push(url),
        },
        drawStage: () => Promise.resolve(PICTURE),
        progress,
        playback: {
            act: action => {
                given.push('act')

                try {
                    action()
                } catch {
                    stop.reason = 'storyStopped'
                }
            },
            stopAuto: () => given.push('stopAuto'),
            forgetTitleCard: () => given.push('forgetTitleCard'),
            clearError: () => {
                given.push('clearError')
                stop.reason = null
            },
            startTyping: () => given.push('startTyping'),
            arrive: () => runtime.arrive(),
            isGameLocked: computed(() => options.isLocked ?? false),
        },
        replayVoice: () => given.push('replayVoice'),
        panels,
        lockedNote: () => 'Locked.',
        messages: () => messagesIn('en').player,
        locale: () => 'en',
        showNotice: message => notices.push(message),
    }))

    move(() => runtime.start(0))
    return { saves, story, runtime, progress, store, timers, panels, openPanel, notices, given, files, stop, move, pick }
}

async function slotSave(store: SaveStore, story: PlayableStory, slot: string): Promise<SaveData | null> {
    return store.read(story.project.id, slot)
}

describe('saves', () => {
    it('draws a picture of the stage for a save the player makes, none for the autosave, and says when it could not autosave', async () => {
        const written = savesOver()

        written.saves.autosave()
        await written.saves.writing()
        const autosaved = await slotSave(written.store, written.story, AUTOSAVE_SLOT)

        expect(autosaved).not.toBeNull()
        expect(autosaved).not.toHaveProperty('picture')
        await written.saves.openSlots('save')
        await written.saves.pickSlot('1')
        expect((await slotSave(written.store, written.story, '1'))?.picture).toBe(PICTURE)
        const refused = savesOver({ store: refusingStore() })

        refused.saves.autosave()
        await refused.saves.writing()
        expect(refused.notices).toEqual([messagesIn('en').player.autosaveFailed])
    })

    it('opens the Save panel with the manual slots and the playthrough as a file, freed a while after it closes', async () => {
        const { saves, panels, openPanel, files, timers } = savesOver()

        await saves.openSlots('save')
        expect(openPanel.value).toBe('save')
        expect(saves.slotSummaries.value.map(summary => summary.slot)).toEqual(['1', '2', '3', '4', '5', '6'])
        expect(saves.saveFile.value).toEqual({ url: 'file:1', name: 'Test 2026-12-09 08h05.json' })
        panels.close()
        await timers.pass(0)
        expect(saves.saveFile.value).toBeNull()
        await timers.pass(SAVE_FILE_KEPT_MILLISECONDS - 1)
        expect(files.freed).toEqual([])
        await timers.pass(1)
        expect(files.freed).toEqual(['file:1'])
    })

    it('opens the Load panel with the autosave first', async () => {
        const { saves, openPanel } = savesOver()

        await saves.openSlots('load')
        expect(openPanel.value).toBe('load')
        expect(saves.slotSummaries.value[0]).toEqual({ slot: AUTOSAVE_SLOT, label: 'Autosave', save: null, savedOn: null, isEnabled: false })
    })

    it('draws the autosave’s picture as the Load panel opens', async () => {
        const { saves } = savesOver()

        saves.autosave()
        await saves.openSlots('load')
        expect(saves.slotSummaries.value[0]).toMatchObject({ slot: AUTOSAVE_SLOT, isEnabled: true, save: { picture: PICTURE } })
    })

    it('lists every manual slot as open to saving, and only slots holding a save as open to loading, dated', async () => {
        const { saves } = savesOver()

        await saves.openSlots('save')
        expect(saves.slotSummaries.value.map(summary => summary.isEnabled)).toEqual([true, true, true, true, true, true])
        await saves.pickSlot('2')
        await saves.openSlots('load')
        expect(saves.slotSummaries.value.map(summary => summary.isEnabled)).toEqual([false, false, true, false, false, false, false])
        expect(saves.slotSummaries.value[2]?.savedOn).toBe(
            new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(NOW),
        )
    })

    it('opens no panel while a lock holds the game', async () => {
        const { saves, openPanel, notices } = savesOver({ isLocked: true })

        await saves.openSlots('save')
        expect(openPanel.value).toBe('none')
        expect(notices).toEqual(['Locked.'])
    })

    it('saves in the slot picked with the option waiting, then loads it back', async () => {
        const { saves, runtime, openPanel, notices, given, store, story, move, pick, progress } = savesOver()

        move(() => runtime.next())
        pick(0)
        await saves.openSlots('save')
        await saves.pickSlot('2')
        expect(openPanel.value).toBe('none')
        expect(notices).toEqual([messagesIn('en').player.savedInSlot({ slot: '2' })])
        expect((await slotSave(store, story, '2'))?.arrivedBy).toEqual(progress.pendingOption())
        move(() => runtime.next())
        await saves.openSlots('load')
        await saves.pickSlot('2')
        expect(runtime.snapshot.step.type).toBe('page')
        expect(given).toEqual(['stopAuto', 'forgetTitleCard', 'clearError', 'act', 'startTyping', 'replayVoice'])
        expect(notices.at(-1)).toBe(messagesIn('en').player.restored.exact)
    })

    it('keeps the stop a loaded save runs into, such as a story that loops', async () => {
        const { saves, runtime, stop } = savesOver()

        await saves.openSlots('save')
        await saves.pickSlot('1')
        stop.reason = 'storyLoops'
        runtime.restoreState = () => {
            throw new Error('The story loops.')
        }
        await saves.openSlots('load')
        await saves.pickSlot('1')
        expect(stop.reason).toBe('storyStopped')
    })

    it('names the save file after the game and the time', () => {
        expect(saveFileName('My game', NOW)).toBe('My game 2026-12-09 08h05.json')
    })
})
