/**
 * The cues the story plays once as it reaches them (sounds, voices, videos, shakes, flashes and party checks), and
 * the page read aloud. Sounds and speech go through the injected audio port. Shakes and flashes are
 * chosen here, with less motion, and handed to the view to play on the layer that owns the element they move.
 */

import { computed, onScopeDispose, readonly, ref, type Ref } from 'vue'
import type { Cue, PlayerStep, StageCatalog, StoredPage } from '@cyberdeck/core'
import type { PlayerSettings } from '../settings/playerSettings'
import type { AudioPort, PlayingAudio } from './audioPort'
import { stageEffectOf, type StageAnimation, type StageEffect, type StageEffectTarget } from './stageEffects'

/** A video over the whole screen, and its captions. */
export interface PlayingVideo {
    url: string
    captionsUrl: string | null
}

export interface CuesDependencies {
    audio: AudioPort
    catalog: Pick<StageCatalog, 'soundUrl' | 'videoUrl' | 'captionsUrl'>
    settings: () => Pick<PlayerSettings, 'musicVolume' | 'soundVolume' | 'voiceVolume' | 'readAloud'>
    /** The story's language, which reads it aloud. */
    language: () => string
    step: () => PlayerStep
    /** The page shown, whose line is heard again when the player comes back to it. */
    page: () => StoredPage | null
    /** The names read aloud: the speaker's, and the name of what is asked: a name, a number or a code. */
    names: {
        speaker: () => string | null
        asked: () => string | null
    }
    /** Skipping passes every cue by, and reads nothing aloud. */
    isSkipping: () => boolean
    /** A video holds the text until it ends. */
    pauseTyping: () => void
    resumeTyping: () => void
    /** Shakes are left out and flashes softened with less motion. */
    lessMotion: () => boolean
    /** Plays an effect's animation on a layer of the stage, or on the character it is aimed at. */
    animate: (target: StageEffectTarget, animation: StageAnimation) => void
    /** Shows the party's cards full screen, `[check party]`. */
    checkParty: () => void
}

export interface Cues {
    /** The video over the whole screen: the text waits until it ends, or the player passes it. */
    readonly playingVideo: Readonly<Ref<PlayingVideo | null>>
    /** The stage's music, silent while a video plays its own sound. */
    readonly musicVolume: Readonly<Ref<number>>
    /** Whether the line of the page, or the page read aloud, is being heard: auto mode waits for it. */
    readonly isVoicePlaying: Readonly<Ref<boolean>>
    /** Whether it was heard to its end. */
    readonly wasVoiceHeard: Readonly<Ref<boolean>>
    playCues: (cues: readonly Cue[]) => void
    /** A new page or choice: the line and the video of the one before stop. */
    leaveStep: () => void
    /** Reads the page or the options aloud, when the player asked for it and nothing else speaks. */
    readAloud: () => void
    /**
     * Coming back to a page, by going back or loading, its line is heard again. Its other cues are
     * not.
     */
    replayVoice: () => void
    /** The video ended or was passed: its line is heard, or the page read aloud, and the text goes on. */
    endVideo: () => void
}

/**
 * What reading a step aloud says: the speaker and the page, the options, or the name of what is asked. A full stop between
 * the parts makes the synthesiser pause in any language, so no words of ours are spoken.
 */
export function spokenText(step: PlayerStep, names: CuesDependencies['names']): string {
    const parts = step.type === 'page' ? [names.speaker() ?? '', step.page.text]
        : step.type === 'choice' ? step.choice.options.map(option => option.text)
            : step.type === 'ask' || step.type === 'askNumber' || step.type === 'askCode' ? [names.asked() ?? ''] : []

    return parts.filter(part => part !== '').join('. ')
}

export function useCues(dependencies: CuesDependencies): Cues {
    const { audio, catalog, settings } = dependencies
    const playingVideo = ref<PlayingVideo | null>(null)
    const isVoicePlaying = ref(false)
    const wasVoiceHeard = ref(false)
    /** Sound effects playing, stopped when the player is closed. */
    const playingSounds = new Set<PlayingAudio>()
    /** The line being spoken: one at a time, stopped as the player moves on. */
    let voice: PlayingAudio | null = null
    /** A line reached with a video, spoken once the video is over. */
    let voiceAfterVideo: string | null = null
    /** The page or options being read aloud, if any. */
    let reading: object | null = null

    function playCues(cues: readonly Cue[]) {
        if (dependencies.isSkipping()) {
            return
        }

        for (const cue of cues) {
            switch (cue.type) {
                case 'sound':
                    playSound(cue.soundId)
                    break
                case 'voice':
                    if (playingVideo.value === null) {
                        playVoice(cue.soundId)
                    } else {
                        voiceAfterVideo = cue.soundId
                    }
                    break
                case 'video':
                    playVideo(cue.videoId)
                    break
                case 'shake':
                case 'flash':
                    playEffect(stageEffectOf(cue, dependencies.lessMotion()))
                    break
                case 'checkParty':
                    dependencies.checkParty()
                    break
            }
        }
    }

    function playEffect(effect: StageEffect | null) {
        if (effect !== null) {
            dependencies.animate(effect.target, effect.animation)
        }
    }

    function playSound(soundId: string) {
        const url = catalog.soundUrl(soundId)

        if (url === null) {
            return
        }
        const forget = () => playingSounds.delete(sound)
        const sound = audio.play(url, settings().soundVolume, { onEnded: forget, onRefused: forget })

        playingSounds.add(sound)
    }

    function playVoice(soundId: string) {
        stopVoice()
        const url = catalog.soundUrl(soundId)

        if (url === null) {
            return
        }
        const line = audio.play(url, settings().voiceVolume, {
            onEnded: () => {
                if (voice === line) {
                    isVoicePlaying.value = false
                    wasVoiceHeard.value = true
                }
            },
            onRefused: () => {
                isVoicePlaying.value = false
            },
        })

        voice = line
        isVoicePlaying.value = true
    }

    function stopVoice() {
        voice?.pause()
        voice = null
        voiceAfterVideo = null
        isVoicePlaying.value = false
        wasVoiceHeard.value = false
        reading = null
        audio.stopSpeaking()
    }

    function readAloud() {
        if (
            !settings().readAloud
            || !audio.canSpeak()
            || dependencies.isSkipping()
            || voice !== null
            || voiceAfterVideo !== null
            || playingVideo.value !== null
        ) {
            return
        }
        const spoken = spokenText(dependencies.step(), dependencies.names)

        if (spoken === '') {
            return
        }
        // Auto mode waits for the page read aloud as for a voice.
        const utterance = {}

        reading = utterance
        isVoicePlaying.value = true
        audio.speak(spoken, dependencies.language(), () => {
            if (reading === utterance) {
                reading = null
                isVoicePlaying.value = false
                wasVoiceHeard.value = true
            }
        })
    }

    function replayVoice() {
        const shown = dependencies.page()
        const line = shown === null
            ? undefined
            : [...shown.commandsBefore, ...shown.inlineCommands].find(command => command.type === 'voice')

        if (line?.type === 'voice' && !dependencies.isSkipping()) {
            playVoice(line.soundId)
        }
    }

    function playVideo(videoId: string) {
        const url = catalog.videoUrl(videoId)

        if (url === null) {
            return
        }
        dependencies.pauseTyping()
        playingVideo.value = { url, captionsUrl: catalog.captionsUrl(videoId) }
    }

    function endVideo() {
        if (playingVideo.value === null) {
            return
        }
        playingVideo.value = null

        if (voiceAfterVideo !== null) {
            playVoice(voiceAfterVideo)
        } else {
            readAloud()
        }
        dependencies.resumeTyping()
    }

    function leaveStep() {
        stopVoice()
        playingVideo.value = null
    }

    onScopeDispose(() => {
        playingSounds.forEach(sound => sound.pause())
        stopVoice()
    })

    return {
        playingVideo: readonly(playingVideo),
        musicVolume: computed(() => playingVideo.value === null ? settings().musicVolume : 0),
        isVoicePlaying: readonly(isVoicePlaying),
        wasVoiceHeard: readonly(wasVoiceHeard),
        playCues,
        leaveStep,
        readAloud,
        replayVoice,
        endVideo,
    }
}
