import type { MadeSound } from '../player/audioPort'

/** How each of the engine's own sounds is made: a burst of noise through a low filter, its pitch, length and loudness. */
const SOUND_SHAPES: Readonly<Record<MadeSound, { frequency: number; seconds: number; gain: number }>> = {
    step: { frequency: 420, seconds: 0.09, gain: 0.5 },
    bump: { frequency: 140, seconds: 0.16, gain: 0.9 },
    door: { frequency: 900, seconds: 0.32, gain: 0.35 },
}

/**
 * The engine's own short sounds, made with the page's Web Audio: a noise burst, filtered and fading out. The
 * audio context is made at the first sound, after the player's first key or tap, as browsers ask.
 */
export function createMadeSounds(): (sound: MadeSound, volume: number) => void {
    let context: AudioContext | null = null

    return (sound, volume) => {
        if (typeof AudioContext === 'undefined' || volume <= 0) {
            return
        }
        context ??= new AudioContext()
        const shape = SOUND_SHAPES[sound]
        const frames = Math.ceil(context.sampleRate * shape.seconds)
        const buffer = context.createBuffer(1, frames, context.sampleRate)
        const samples = buffer.getChannelData(0)

        for (let frame = 0; frame < frames; frame++) {
            // Noise fading out as it goes: a scuff, a thud or a creak once filtered.
            samples[frame] = (Math.random() * 2 - 1) * (1 - frame / frames) ** 2
        }
        const source = context.createBufferSource()
        const filter = context.createBiquadFilter()
        const gain = context.createGain()

        source.buffer = buffer
        filter.type = sound === 'door' ? 'bandpass' : 'lowpass'
        filter.frequency.value = shape.frequency
        gain.gain.value = shape.gain * volume
        source.connect(filter).connect(gain).connect(context.destination)
        source.start()
    }
}
