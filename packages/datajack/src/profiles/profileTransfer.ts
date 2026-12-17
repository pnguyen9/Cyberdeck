import { isPlainIdentifier, type ProgressData } from '@cyberdeck/core'
import { readStoredText, removeStored, removeStoredStartingWith, storageKeysStartingWith, writeStoredText } from '@cyberdeck/stage'
import type { GameLibrary } from '../model/gameLibrary'
import type { SampleRecord } from '../model/sampleShelf'
import { PinNotKeptError, type ProfileLocks } from '../model/profileLocks'
import { ProfileFileError, SAVE_SLOTS, writeProfileFile, type ProfileContents, type ProfileToWrite } from '../model/profileFile'
import { gameSettingsKey, lookKey, profileLanguageKey, settingsKey } from '../model/profileKeys'
import type { Profile, ProfileStore } from '../model/profileStore'

interface ProfileTransferOptions {
    store: ProfileStore
    library: GameLibrary
    locks: ProfileLocks
    samples: SampleRecord
    /** The page's storage (`localStorage`), which keeps the profile's settings, look, language and PIN. */
    storage: () => Storage
    /** The date a profile file says it was exported on. */
    now: () => Date
}

/** What an import brought: for the player to see it all came. */
interface ImportOutcome {
    profile: Profile
    games: number
    saves: number
}

/**
 * Exports profiles to profile files, and imports them, always as new profiles. Also removes
 * profiles, with everything Datajack keeps for them.
 */
export function createProfileTransfer({ store, library, locks, samples, storage, now }: ProfileTransferOptions) {
    const writeKept = (key: string, value: string | null) => {
        if (value === null) {
            removeStored(storage, key)
        } else if (!writeStoredText(storage, key, value)) {
            throw new ProfileFileError({ code: 'settingsNotWritten' })
        }
    }
    const gameSettingsKeys = (profileId: string) => storageKeysStartingWith(storage(), gameSettingsKey(profileId, ''))

    /** Everything the profile has, as the file carries it. */
    async function gather(profile: Pick<Profile, 'id' | 'name'>): Promise<ProfileToWrite> {
        const games = await library.gameNames(profile.id)
        // Saves of games no longer in the library come too: installed again, they are played on.
        const saveStore = store.saveStore(profile.id)
        const gameIds = [...new Set([...games.map(game => game.id), ...await store.savedGames(profile.id)])].filter(isPlainIdentifier)
        const saves: ProfileToWrite['saves'] = []
        const progress: ProgressData[] = []

        for (const gameId of gameIds) {
            for (const slot of SAVE_SLOTS) {
                const save = await saveStore.read(gameId, slot)

                if (save !== null) {
                    saves.push({ gameId, slot, save })
                }
            }
            const gameProgress = await saveStore.readProgress(gameId)

            if (gameProgress !== null) {
                progress.push(gameProgress)
            }
        }
        const gameSettingsPrefix = gameSettingsKey(profile.id, '')

        return {
            profile: { id: profile.id, name: profile.name },
            games,
            archiveOf: gameId => library.archive(gameId, profile.id),
            saves,
            progress,
            settings: readStoredText(storage, settingsKey(profile.id)),
            gameSettings: Object.fromEntries(
                gameSettingsKeys(profile.id).map(key => [key.slice(gameSettingsPrefix.length), readStoredText(storage, key) ?? '']),
            ),
            look: readStoredText(storage, lookKey(profile.id)),
            language: readStoredText(storage, profileLanguageKey(profile.id)),
            samples: samples.read(profile.id),
            pin: locks.carried(profile.id),
        }
    }

    /** Gives the new profile what the file has: its games, its saves, what the page keeps for it, its PIN. */
    async function apply(contents: ProfileContents, profileId: string): Promise<{ games: number; saves: number }> {
        for (const game of contents.games) {
            await library.installArchive(game.archive, profileId)
        }
        const saveStore = store.saveStore(profileId)

        for (const { gameId, slot, save } of contents.saves) {
            if (!await saveStore.write(gameId, slot, save)) {
                throw new ProfileFileError({ code: 'saveNotWritten', gameName: save.game.name, slot })
            }
        }

        for (const progress of contents.progress) {
            if (!await saveStore.writeProgress(progress.game.id, progress)) {
                throw new ProfileFileError({ code: 'progressNotWritten', gameName: progress.game.name })
            }
        }
        writeKept(settingsKey(profileId), contents.settings)
        Object.entries(contents.gameSettings).forEach(([gameId, value]) => writeKept(gameSettingsKey(profileId, gameId), value))
        writeKept(lookKey(profileId), contents.look)
        writeKept(profileLanguageKey(profileId), contents.language)
        samples.replace(profileId, contents.samples)

        // A PIN that cannot be read is left out: the profile comes unlocked rather than locked for ever.
        if (contents.pin !== null) {
            try {
                locks.restore(profileId, contents.pin)
            } catch (error) {
                throw error instanceof PinNotKeptError ? new ProfileFileError({ code: 'pinNotWritten' }) : error
            }
        }
        return { games: contents.games.length, saves: contents.saves.length }
    }

    /** What the page keeps for the profile, besides its saves and its PIN. */
    function forgetKept(profileId: string) {
        [settingsKey(profileId), lookKey(profileId), profileLanguageKey(profileId)].forEach(key => removeStored(storage, key))
        removeStoredStartingWith(storage, gameSettingsKey(profileId, ''))
    }

    /**
     * Removes the profile. Its library goes first, since nothing could reach it once the profile is
     * gone. This holds on the desktop too. There the profile's saves stay, because they are in a folder
     * the player chose, while the games are in Datajack's own folder.
     */
    async function remove(profile: Pick<Profile, 'id'>) {
        await library.removeAll(profile.id)
        await store.remove(profile.id)
        locks.remove(profile.id)
        forgetKept(profile.id)
    }

    return {
        /** The profile as one file. */
        async exportFile(profile: Pick<Profile, 'id' | 'name'>, exportedAt = now()): Promise<Uint8Array<ArrayBuffer>> {
            return writeProfileFile(await gather(profile), exportedAt)
        },

        /**
         * Makes a new profile of the file, under that name. The profile gets a new identifier, never the
         * file's, so that it takes the place of no profile here. If any part of it cannot be written, the
         * profile is removed again, as when the player removes one, and the error is thrown. On the
         * desktop, saves already written then stay in its folder.
         */
        async importFile(contents: ProfileContents, name: string, saveFolder: string | null): Promise<ImportOutcome> {
            const { lastUsedId } = await store.list()
            const profile = await store.create(name, saveFolder)

            try {
                // Imported, not chosen: the profile opened at the next start stays the one it was.
                await store.use(lastUsedId)
                return { profile, ...await apply(contents, profile.id) }
            } catch (error) {
                await remove(profile).catch(() => undefined)
                throw error
            }
        },

        remove,
    }
}

export type ProfileTransfer = ReturnType<typeof createProfileTransfer>
