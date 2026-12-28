/**
 * Saves: the autosave written at every page and choice, the slots the player saves in and loads
 * from, the playthrough as a file to download, and resuming a save.
 */

import { computed, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import {
    safeFileName,
    stateFromSave,
    toSave,
    withLasting,
    type PlayableStory,
    type RestoreOutcome,
    type SaveData,
    type SeedSource,
    type StageState,
    type StoryRuntime,
} from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'
import type { Panels } from './usePanels'
import type { Playback } from '../playback/usePlayback'
import type { Scheduler } from '../ports/timers'
import { AUTOSAVE_SLOT, MANUAL_SLOTS } from '../shared/saveSlots'
import type { SaveStore } from '../shared/saveStore'
import type { PlayerProgress } from './useProgress'

/**
 * The file's address is freed a while after the panel closes, never at once: clicking its link closes
 * the panel, and the browser starts the download only after the click, from that address.
 */
export const SAVE_FILE_KEPT_MILLISECONDS = 60_000

/** The player's messages that word saving and loading. */
export type SavesMessages = Pick<
    Messages['player'],
    'autosaveFailed' | 'saveFailed' | 'savedInSlot' | 'restored' | 'autosaveSlot' | 'slot'
>

/** Addresses the page can download a text from, which take memory until they are freed. */
export interface SaveFiles {
    /** An address for the text as a JSON file. */
    urlOf: (json: string) => string
    free: (url: string) => void
}

/** The playthrough as a file to download: its address and its name. */
export interface SaveFile {
    url: string
    name: string
}

export interface SavesDependencies {
    runtime: Pick<StoryRuntime, 'exportState' | 'snapshot' | 'restoreState' | 'isArriving'>
    story: () => PlayableStory
    saveStore: () => SaveStore
    /** The date and time now, which a save records and its file is named after. */
    now: () => Date
    scheduler: Scheduler
    files: SaveFiles
    /** The seed of a save resumed without one. */
    newSeed: SeedSource
    /** A picture of the stage for the list of saves to show. Null where it cannot be drawn. */
    drawStage: (stage: StageState) => Promise<string | null>
    progress: Pick<PlayerProgress, 'progress' | 'pendingOption' | 'arriveBy'>
    playback: Pick<Playback, 'act' | 'stopAuto' | 'forgetTitleCard' | 'clearError' | 'startTyping' | 'isGameLocked' | 'arrive'>
    /** A save resumed: the line of its page is heard again. */
    replayVoice: () => void
    panels: Pick<Panels, 'openPanel' | 'open' | 'close'>
    /** Why saving and loading are locked, as the player is told. */
    lockedNote: () => string | null
    messages: () => SavesMessages
    /** The language of the screens, which writes the dates of the saves. */
    locale: () => string
    showNotice: (message: string) => void
}

/** A slot as read, with the save it holds, if any. */
interface ReadSlot {
    slot: string
    label: string
    save: SaveData | null
}

/** A slot of the Save or Load panel, with the save it holds, if any. */
export interface SlotSummary extends ReadSlot {
    /** The date of its save, as the language of the screens writes it. Null without a save. */
    savedOn: string | null
    /** Saving goes into any manual slot. Loading needs a save, and never writes the autosave. */
    isEnabled: boolean
}

export interface Saves {
    /** The slots the Save or Load panel lists, with what each holds. */
    readonly slotSummaries: Readonly<Ref<SlotSummary[]>>
    /** The playthrough as a file, offered while the Save panel is open: nothing moves in the meantime. */
    readonly saveFile: Readonly<Ref<SaveFile | null>>
    /** Writes the autosave, in the order the pages came. */
    autosave: () => void
    /** Reads the slots and opens the panel, unless a lock holds the game. */
    openSlots: (mode: 'save' | 'load') => Promise<void>
    /** Saves in the slot picked, or loads it, and closes the panel. */
    pickSlot: (slot: string) => Promise<void>
    /** `fromMapPoint`: a point of the map, where the lasting values stay as the profile keeps them now. */
    resume: (save: SaveData, fromMapPoint?: boolean) => void
    /** Settles once the autosaves asked so far are written. */
    writing: () => Promise<void>
}

/** A save file's name: the game's and the date and time, as the player's clock reads them. */
export function saveFileName(gameName: string, date: Date): string {
    const twoDigits = (value: number) => String(value).padStart(2, '0')
    const day = `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
    const stamp = `${day} ${twoDigits(date.getHours())}h${twoDigits(date.getMinutes())}`

    return `${safeFileName(`${gameName} ${stamp}`, 'save')}.json`
}

export function useSaves(dependencies: SavesDependencies): Saves {
    const { runtime, story, saveStore, progress, playback, panels, messages, showNotice } = dependencies
    const { openPanel } = panels
    const readSlots = shallowRef<{ mode: 'save' | 'load'; slots: ReadSlot[] }>({ mode: 'save', slots: [] })
    const slotSummaries = computed<SlotSummary[]>(() => {
        const { mode, slots } = readSlots.value
        const dateFormat = new Intl.DateTimeFormat(dependencies.locale(), { dateStyle: 'medium', timeStyle: 'short' })

        return slots.map(read => ({
            ...read,
            savedOn: read.save === null ? null : dateFormat.format(new Date(read.save.savedAt)),
            isEnabled: mode === 'save' ? read.slot !== AUTOSAVE_SLOT : read.save !== null,
        }))
    })
    const saveFile = shallowRef<SaveFile | null>(null)
    /** Autosaves are chained: one slow to write never lets an older one land over a newer one. */
    let autosaving: Promise<void> = Promise.resolve()
    /** Set while the slots are read, so that a second press does not open the panel twice. */
    let isOpeningSlots = false

    /** The playthrough as it stands. */
    function currentSave(now = dependencies.now()): SaveData {
        const made = toSave(story(), runtime.exportState(), now.toISOString())
        // The option picked last travels with the save, so that resuming it links the choice it leads to.
        const pendingOption = progress.pendingOption()

        return pendingOption === null ? made : { ...made, arrivedBy: pendingOption }
    }

    /** A save of where the game stands now, with a picture of its stage for the list of saves to show. */
    async function withPicture(save: SaveData): Promise<SaveData> {
        const picture = await dependencies.drawStage(runtime.snapshot.stage).catch(() => null)

        return picture === null ? save : { ...save, picture }
    }

    /** A slot's save as the panel shows it: the autosave, always of where the game stands, has its picture drawn only here. */
    async function readSlot(gameId: string, slot: string): Promise<SaveData | null> {
        if (slot !== AUTOSAVE_SLOT) {
            return saveStore().read(gameId, slot)
        }
        await autosaving
        const save = await saveStore().read(gameId, slot)

        return save === null ? null : withPicture(save)
    }

    /** Made at every page and every step of a walk, so without a picture, drawn once the Load panel shows it: one each time slows a phone down. */
    function autosave() {
        // The party is on its way to a mark: what plays there autosaves, where a save made now would resume past it.
        if (runtime.isArriving) {
            return
        }
        const save = currentSave()

        autosaving = autosaving
            .then(() => saveStore().write(story().project.id, AUTOSAVE_SLOT, save))
            .then(isWritten => {
                if (!isWritten) {
                    showNotice(messages().autosaveFailed)
                }
            })
            .catch(() => showNotice(messages().autosaveFailed))
    }

    function forgetSaveFile() {
        if (saveFile.value !== null) {
            const { url } = saveFile.value

            dependencies.scheduler.start(() => dependencies.files.free(url), SAVE_FILE_KEPT_MILLISECONDS)
            saveFile.value = null
        }
    }

    async function openSlots(mode: 'save' | 'load') {
        // A save holds what the mark being walked onto plays, never the party standing past it. What plays may lock the game.
        playback.arrive()

        if (playback.isGameLocked.value) {
            showNotice(dependencies.lockedNote() ?? '')
            return
        }

        if (isOpeningSlots) {
            return
        }
        isOpeningSlots = true

        try {
            await readSlotsFor(mode)
        } finally {
            isOpeningSlots = false
        }
    }

    async function readSlotsFor(mode: 'save' | 'load') {
        const gameId = story().project.id

        if (mode === 'save') {
            const now = dependencies.now()
            const save = await withPicture(currentSave(now))

            saveFile.value = {
                url: dependencies.files.urlOf(JSON.stringify(save, null, 2)),
                name: saveFileName(story().project.name, now),
            }
        }
        const slots = [
            ...(mode === 'load' ? [{ slot: AUTOSAVE_SLOT, label: messages().autosaveSlot }] : []),
            ...MANUAL_SLOTS.map(slot => ({ slot, label: messages().slot({ slot }) })),
        ]

        readSlots.value = {
            mode,
            slots: await Promise.all(slots.map(async read => ({ ...read, save: await readSlot(gameId, read.slot) }))),
        }
        panels.open(mode)
    }

    async function pickSlot(slot: string) {
        const gameId = story().project.id
        const mode = openPanel.value

        panels.close()

        if (mode === 'save') {
            const isWritten = await saveStore().write(gameId, slot, await withPicture(currentSave()))

            showNotice(isWritten ? messages().savedInSlot({ slot }) : messages().saveFailed)
        } else {
            const save = await saveStore().read(gameId, slot)

            if (save !== null) {
                resume(save)
            }
        }
    }

    function resume(save: SaveData, fromMapPoint = false) {
        playback.stopAuto()
        playback.forgetTitleCard()
        let outcome: RestoreOutcome = 'exact'
        const state = stateFromSave(story(), save, dependencies.newSeed)

        progress.arriveBy(save.arrivedBy ?? null, state.choices.length)
        const lasting = progress.progress.value.lasting ?? { decisions: {}, counters: {} }

        playback.clearError()
        playback.act(() => {
            outcome = runtime.restoreState(fromMapPoint ? withLasting(story(), state, lasting) : state)
        })
        playback.startTyping()
        dependencies.replayVoice()
        showNotice(messages().restored[outcome])
    }

    watch(openPanel, panel => {
        if (panel !== 'save') {
            forgetSaveFile()
        }
    })
    onScopeDispose(forgetSaveFile)

    return { slotSummaries, saveFile, autosave, openSlots, pickSlot, resume, writing: () => autosaving }
}
