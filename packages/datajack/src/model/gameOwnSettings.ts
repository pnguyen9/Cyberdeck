/** Which games of the profile have settings of their own, their language among them, the others following the profile's. */
export interface GameOwnSettings {
    hasOwn: (gameId: string) => boolean
    /** Gives a game settings of its own, or has it follow the profile's, its own set aside. */
    chooseOwn: (gameId: string, isOwn: boolean) => void
    /** Gives a game whose language was picked by an earlier version settings of its own, unless the language was set aside with them. */
    ownForLanguage: (gameId: string) => void
}
