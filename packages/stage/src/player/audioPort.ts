/** A sound or a spoken line playing, which can be stopped. */
export interface PlayingAudio {
    pause(): void
}

/** What happens to a sound once it starts. */
export interface AudioEvents {
    /** Heard to its end. */
    onEnded: () => void
    /** The browser refused to play it: before the page received a click or a key, or a file it cannot read. */
    onRefused: () => void
}

/** The short sounds the engine makes itself, with no file: a footstep, a bump into a wall, a door opening. */
export type MadeSound = 'step' | 'bump' | 'door'

/** Sounds and speech: the browser's in the player, a record of what was asked in tests. */
export interface AudioPort {
    /** Plays a sound file at a volume from 0 to 1. */
    play(url: string, volume: number, events: AudioEvents): PlayingAudio
    /** Makes one of the engine's own sounds, at a volume from 0 to 1. */
    playMade(sound: MadeSound, volume: number): void
    /** Whether the browser can read text aloud. */
    canSpeak(): boolean
    /** Reads text aloud in a language. `onFinished` is called once it is read, or reading it failed. */
    speak(text: string, language: string, onFinished: () => void): void
    /** Stops reading aloud, and drops what was waiting to be read. */
    stopSpeaking(): void
}
