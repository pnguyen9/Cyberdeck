/** The game unfolded in each profile's library, so that coming back to the library finds it still open. */
export interface OpenGameMemory {
    /** The game left unfolded in the profile's library, or null when none is. */
    get: (profileId: string) => string | null
    remember: (profileId: string, gameId: string) => void
    forget: (profileId: string) => void
}

/** A memory kept while Datajack runs, forgotten when it closes. */
export function createOpenGameMemory(): OpenGameMemory {
    const gameByProfile = new Map<string, string>()

    return {
        get: profileId => gameByProfile.get(profileId) ?? null,
        remember: (profileId, gameId) => {
            gameByProfile.set(profileId, gameId)
        },
        forget: (profileId) => {
            gameByProfile.delete(profileId)
        },
    }
}
