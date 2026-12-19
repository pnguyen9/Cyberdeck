import type { AudioPort } from '../player/audioPort'
import { createMadeSounds } from './madeSounds'

/** The browser's audio elements and speech synthesis behind the player's audio port. */
export function createBrowserAudio(): AudioPort {
    const canSpeak = () => typeof speechSynthesis !== 'undefined'

    return {
        play(url, volume, events) {
            const audio = new Audio(url)

            audio.volume = volume
            audio.addEventListener('ended', events.onEnded)
            audio.play().catch(events.onRefused)
            return { pause: () => audio.pause() }
        },
        playMade: createMadeSounds(),
        canSpeak,
        speak(text, language, onFinished) {
            const utterance = new SpeechSynthesisUtterance(text)

            utterance.lang = language
            utterance.addEventListener('end', onFinished)
            utterance.addEventListener('error', onFinished)
            speechSynthesis.speak(utterance)
        },
        stopSpeaking() {
            if (canSpeak()) {
                speechSynthesis.cancel()
            }
        },
    }
}
