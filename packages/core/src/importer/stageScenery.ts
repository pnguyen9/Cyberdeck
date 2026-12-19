import type { StageHandler } from './stageInstruction'

const readBackground: StageHandler = ({ text }) => text === '' ? null : { type: 'background', background: text }

/** `[music: victory, once]`: the track plays once, not in a loop. */
const ONCE = /^(?<track>.+?)\s*,\s*once$/i

/** `[music: stop]` silences the music, `once` after it changing nothing. */
const isStop = (track: string) => track.toLowerCase() === 'stop'

const readMusic: StageHandler = ({ directive, text }) => {
    const track = ONCE.exec(directive.written ?? text)?.groups?.track

    if (track !== undefined) {
        return isStop(track) ? { type: 'music', track: null } : { type: 'music', track, once: true }
    }
    return text === '' ? null : { type: 'music', track: isStop(text) ? null : text }
}

const readSound: StageHandler = ({ text }) => text === '' ? null : { type: 'sound', sound: text }

const readVoice: StageHandler = ({ text }) => text === '' ? null : { type: 'voice', sound: text }

const readVideo: StageHandler = ({ text }) => text === '' ? null : { type: 'video', video: text }

const readIllustration: StageHandler = ({ text }) =>
    text === '' ? null : { type: 'illustration', illustration: text.toLowerCase() === 'none' ? null : text }

/** What the stage shows and plays besides its characters, by directive name. */
export const SCENERY_HANDLERS: Readonly<Record<string, StageHandler>> = {
    bg: readBackground,
    background: readBackground,
    music: readMusic,
    sound: readSound,
    voice: readVoice,
    video: readVideo,
    illustration: readIllustration,
    cg: readIllustration,
}
