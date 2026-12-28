/**
 * A game whose settings are asked for from its card: its name as shown, its languages, and the one its next new game
 * plays in with settings of its own (`language`) and with the profile's (`profileLanguage`).
 */
export interface GameSettingsAsked {
    id: string
    name: string
    languages: readonly string[]
    language: string
    profileLanguage: string
}
