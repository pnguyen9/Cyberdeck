import { afterEach, describe, expect, it } from 'vitest'
import { ref, shallowRef } from 'vue'
import { StoryRuntime, type Cue, type PlayerStep, type StoredPage } from '@cyberdeck/core'
import { defaultPlayerSettings } from '../src/settings/playerSettings'
import type { AudioEvents, AudioPort } from '../src/player/audioPort'
import { aimedFlashAnimation, flashAnimation, shakeAnimation, type StageEffect } from '../src/player/stageEffects'
import { spokenText, useCues } from '../src/player/useCues'
import { BETWEEN_LOOKS_MILLISECONDS, LOOKING_AHEAD_MILLISECONDS, usePicturesAhead } from '../src/player/usePicturesAhead'
import { inScope, stopScopes } from './effectScopes'
import { createFakeTimers } from './fakeTimers'
import { storyFromText } from './storyFromText'

afterEach(stopScopes)

interface PlayedSound {
    url: string
    volume: number
    events: AudioEvents
    isPaused: boolean
}

/** An audio port that keeps what it was asked to play and speak, for the test to end or refuse. */
function recordingAudio() {
    const played: PlayedSound[] = []
    const spoken: { text: string; language: string; finish: () => void }[] = []
    const held = { canSpeak: true, speechStops: 0 }
    const audio: AudioPort = {
        play: (url, volume, events) => {
            const sound = { url, volume, events, isPaused: false }

            played.push(sound)
            return { pause: () => { sound.isPaused = true } }
        },
        playMade: () => {},
        canSpeak: () => held.canSpeak,
        speak: (text, language, finish) => spoken.push({ text, language, finish }),
        stopSpeaking: () => { held.speechStops += 1 },
    }

    return { audio, played, spoken, held }
}

const SOUND = { type: 'sound', soundId: 'bell' } as const satisfies Cue
const VOICE = { type: 'voice', soundId: 'line' } as const satisfies Cue
const VIDEO = { type: 'video', videoId: 'intro' } as const satisfies Cue

function pageStep(text: string): PlayerStep {
    return { type: 'page', page: { id: 'page', text } } as PlayerStep
}

function cuesOver(options: { readAloud?: boolean; lessMotion?: boolean } = {}) {
    const { audio, played, spoken, held } = recordingAudio()
    const settings = { ...defaultPlayerSettings(null), musicVolume: 0.6, soundVolume: 0.5, voiceVolume: 0.8, readAloud: options.readAloud ?? false }
    const step = shallowRef<PlayerStep>(pageStep('Hello.'))
    const page = shallowRef<StoredPage | null>(null)
    const isSkipping = ref(false)
    const given: string[] = []
    const effects: StageEffect[] = []
    const cues = inScope(() => useCues({
        audio,
        catalog: {
            soundUrl: soundId => soundId === 'missing' ? null : `sounds/${soundId}`,
            videoUrl: videoId => `videos/${videoId}`,
            captionsUrl: () => null,
        },
        settings: () => settings,
        language: () => 'fr',
        step: () => step.value,
        page: () => page.value,
        names: { speaker: () => 'Ana', asked: () => null },
        isSkipping: () => isSkipping.value,
        pauseTyping: () => given.push('pauseTyping'),
        resumeTyping: () => given.push('resumeTyping'),
        lessMotion: () => options.lessMotion ?? false,
        animate: (target, animation) => effects.push({ target, animation }),
        checkParty: () => given.push('checkParty'),
    }))

    return { cues, played, spoken, held, step, page, isSkipping, given, effects }
}

describe('cues', () => {
    it('shows the party full screen at a party check, unless skipping', () => {
        const { cues, given, isSkipping } = cuesOver()

        cues.playCues([{ type: 'checkParty' }])
        isSkipping.value = true
        cues.playCues([{ type: 'checkParty' }])
        expect(given).toEqual(['checkParty'])
    })

    it('plays a sound at the sound volume, and stops those still playing when the player closes', () => {
        const { cues, played } = cuesOver()

        cues.playCues([SOUND, SOUND])
        expect(played.map(sound => [sound.url, sound.volume])).toEqual([['sounds/bell', 0.5], ['sounds/bell', 0.5]])
        played[0]?.events.onEnded()
        stopScopes()
        expect(played.map(sound => sound.isPaused)).toEqual([false, true])
    })

    it('plays nothing while skipping, nor a sound without a file', () => {
        const { cues, played, isSkipping } = cuesOver()

        cues.playCues([{ type: 'sound', soundId: 'missing' }])
        isSkipping.value = true
        cues.playCues([SOUND, VOICE])
        expect(played).toEqual([])
    })

    it('speaks one line at a time, heard once it ends', () => {
        const { cues, played } = cuesOver()

        cues.playCues([VOICE])
        expect(cues.isVoicePlaying.value).toBe(true)
        cues.playCues([VOICE])
        expect(played.map(sound => sound.isPaused)).toEqual([true, false])
        played[0]?.events.onEnded()
        expect(cues.wasVoiceHeard.value).toBe(false)
        played[1]?.events.onEnded()
        expect(cues.isVoicePlaying.value).toBe(false)
        expect(cues.wasVoiceHeard.value).toBe(true)
    })

    it('lets auto mode go on when the browser refuses a line', () => {
        const { cues, played } = cuesOver()

        cues.playCues([VOICE])
        played[0]?.events.onRefused()
        expect(cues.isVoicePlaying.value).toBe(false)
        expect(cues.wasVoiceHeard.value).toBe(false)
    })

    it('holds the text and the line under a video, then plays them once it ends', () => {
        const { cues, played, given } = cuesOver()

        cues.playCues([VIDEO, VOICE])
        expect(cues.playingVideo.value).toEqual({ url: 'videos/intro', captionsUrl: null })
        expect(played).toEqual([])
        cues.endVideo()
        expect(cues.playingVideo.value).toBeNull()
        expect(played.map(sound => sound.url)).toEqual(['sounds/line'])
        expect(given).toEqual(['pauseTyping', 'resumeTyping'])
        cues.endVideo()
        expect(given).toEqual(['pauseTyping', 'resumeTyping'])
    })

    it('silences the music while a video plays its own sound', () => {
        const { cues } = cuesOver()

        expect(cues.musicVolume.value).toBe(0.6)
        cues.playCues([VIDEO])
        expect(cues.musicVolume.value).toBe(0)
        cues.endVideo()
        expect(cues.musicVolume.value).toBe(0.6)
    })

    it('shakes the scene and flashes over it, on the layer each moves', () => {
        const { cues, effects } = cuesOver()
        const shake = { type: 'shake', strength: 'light', durationMs: null } as const satisfies Cue
        const flash = { type: 'flash', color: 'white', durationMs: null } as const satisfies Cue

        cues.playCues([shake, flash])
        expect(effects).toEqual([
            { target: { layer: 'scene' }, animation: shakeAnimation(shake, false) },
            { target: { layer: 'flash' }, animation: flashAnimation(flash, false) },
        ])
    })

    it('shakes and flashes one character when aimed at it, a smaller shake and a flash shaped like its picture', () => {
        const { cues, effects } = cuesOver()
        const shake = { type: 'shake', strength: 'strong', durationMs: null, characterId: 'bryn' } as const satisfies Cue
        const flash = { type: 'flash', color: 'red', durationMs: 200, characterId: 'bryn' } as const satisfies Cue

        cues.playCues([shake, flash])
        expect(effects).toEqual([
            { target: { characterId: 'bryn' }, animation: shakeAnimation(shake, false) },
            { target: { characterId: 'bryn' }, animation: aimedFlashAnimation(flash, false) },
        ])
        expect(shakeAnimation(shake, false)?.keyframes[0]).toEqual({ transform: 'translate(19.2px, -7.68px)' })
        expect(aimedFlashAnimation(flash, true).options.duration).toBe(600)
    })

    it('leaves the shake out and softens the flash with less motion', () => {
        const { cues, effects } = cuesOver({ lessMotion: true })
        const shake = { type: 'shake', strength: 'strong', durationMs: null } as const satisfies Cue
        const flash = { type: 'flash', color: 'red', durationMs: null } as const satisfies Cue

        cues.playCues([shake, flash])
        expect(effects).toEqual([{ target: { layer: 'flash' }, animation: flashAnimation(flash, true) }])
    })

    it('stops the line and the video of the step before', () => {
        const { cues, played, held } = cuesOver()

        cues.playCues([VIDEO])
        cues.playCues([VOICE])
        cues.endVideo()
        cues.leaveStep()
        expect(played[0]?.isPaused).toBe(true)
        expect(cues.isVoicePlaying.value).toBe(false)
        expect(cues.playingVideo.value).toBeNull()
        expect(held.speechStops).toBeGreaterThan(0)
    })

    it('hears the line of a page come back to again', () => {
        const { cues, played, page } = cuesOver()

        page.value = { commandsBefore: [], inlineCommands: [VOICE] } as unknown as StoredPage
        cues.replayVoice()
        expect(played.map(sound => sound.url)).toEqual(['sounds/line'])
    })
})

describe('reading aloud', () => {
    it('reads the speaker and the page in the story’s language, and waits for the end as for a voice', () => {
        const { cues, spoken } = cuesOver({ readAloud: true })

        cues.readAloud()
        expect(spoken.map(reading => [reading.text, reading.language])).toEqual([['Ana. Hello.', 'fr']])
        expect(cues.isVoicePlaying.value).toBe(true)
        spoken[0]?.finish()
        expect(cues.isVoicePlaying.value).toBe(false)
        expect(cues.wasVoiceHeard.value).toBe(true)
    })

    it('ignores the end of a reading the player moved on from', () => {
        const { cues, spoken } = cuesOver({ readAloud: true })

        cues.readAloud()
        cues.leaveStep()
        cues.readAloud()
        spoken[0]?.finish()
        expect(cues.isVoicePlaying.value).toBe(true)
    })

    it('reads nothing unless asked, where the browser cannot, or over a voice', () => {
        const unasked = cuesOver()

        unasked.cues.readAloud()
        expect(unasked.spoken).toEqual([])
        const mute = cuesOver({ readAloud: true })

        mute.held.canSpeak = false
        mute.cues.readAloud()
        expect(mute.spoken).toEqual([])
        const voiced = cuesOver({ readAloud: true })

        voiced.cues.playCues([VOICE])
        voiced.cues.readAloud()
        expect(voiced.spoken).toEqual([])
    })

    it('reads the options of a choice, the name of what is asked, and the end says nothing', () => {
        const names = { speaker: () => null, asked: () => 'Hero' }
        const choice = { type: 'choice', choice: { options: [{ text: 'Left' }, { text: 'Right' }] } } as PlayerStep

        expect(spokenText(choice, names)).toBe('Left. Right')
        expect(['ask', 'askNumber', 'askCode'].map(type => spokenText({ type } as PlayerStep, names))).toEqual(['Hero', 'Hero', 'Hero'])
        expect(spokenText({ type: 'end', endingId: null }, names)).toBe('')
    })
})

describe('stage effects', () => {
    it('shakes in ever smaller jolts, and not at all with less motion', () => {
        const shake = { type: 'shake', strength: 'strong', durationMs: 400 } as const satisfies Cue
        const animation = shakeAnimation(shake, false)

        expect(animation?.keyframes[0]).toEqual({ transform: 'translate(32px, -12.8px)' })
        expect(animation?.keyframes.at(-1)).toEqual({ transform: 'none' })
        expect(animation?.options).toEqual({ duration: 400, easing: 'linear' })
        expect(shakeAnimation(shake, true)).toBeNull()
    })

    it('flashes dimmer and slower with less motion', () => {
        const flash = { type: 'flash', color: 'red', durationMs: 200 } as const satisfies Cue

        expect(flashAnimation(flash, false).keyframes[0]).toEqual({ opacity: 1, background: '#e11d48' })
        const soft = flashAnimation(flash, true)

        expect(soft.keyframes[0]).toEqual({ opacity: 0.35, background: '#e11d48' })
        expect(soft.options.duration).toBe(600)
    })
})

describe('pictures ahead', () => {
    const STORY = ['[background: Street]', 'Hello.', '[background: Park]', 'Next.']

    function picturesAhead(frameMilliseconds = 0) {
        const story = storyFromText(STORY)
        const runtime = new StoryRuntime(story)
        const timers = createFakeTimers()
        let ticks = 0
        const readied: string[] = []
        const ahead = inScope(() => usePicturesAhead({
            runtime,
            story: () => story,
            catalog: {
                backgroundUrl: backgroundId => `backgrounds/${backgroundId}`,
                illustrationUrl: () => null,
                expressionUrl: () => null,
                framing: () => 'fullBody',
            },
            scheduler: timers.scheduler,
            clock: { now: () => (ticks += 1) * frameMilliseconds },
            readyPicture: url => readied.push(url),
            readyFeet: url => readied.push(`feet ${url}`),
        }))

        runtime.start(0)
        return { ahead, runtime, timers, readied }
    }

    it('readies the pictures of this stop and the next ones once it is on screen', async () => {
        const { ahead, timers, readied } = picturesAhead()

        ahead.prepareAhead()
        expect(readied).toEqual([])
        await timers.pass(0)
        expect(readied.length).toBe(2)
        expect(readied.every(url => url.startsWith('backgrounds/'))).toBe(true)
    })

    it('looks once for the stop shown, and stops looking when the player closes', () => {
        const { ahead, timers } = picturesAhead()

        ahead.prepareAhead()
        ahead.prepareAhead()
        expect(timers.waitingCount()).toBe(1)
        stopScopes()
        expect(timers.waitingCount()).toBe(0)
    })

    it('looks a little at a time on a slow machine, yet as far, at every stop', async () => {
        const { ahead, timers, readied } = picturesAhead(LOOKING_AHEAD_MILLISECONDS)

        for (let stop = 0; stop < 6; stop += 1) {
            readied.length = 0
            ahead.prepareAhead()
            await timers.pass(0)
            expect(readied).toHaveLength(1)
            await timers.pass(BETWEEN_LOOKS_MILLISECONDS)
            expect(readied).toHaveLength(2)
            await timers.pass(10 * BETWEEN_LOOKS_MILLISECONDS)
            expect(timers.waitingCount()).toBe(0)
        }
    })
})
