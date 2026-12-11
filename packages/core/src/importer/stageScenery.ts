import type { StageHandler } from './stageInstruction'

const readBackground: StageHandler = ({ text }) => text === '' ? null : { type: 'background', background: text }

const readMusic: StageHandler = ({ text }) => text === '' ? null : { type: 'music', track: text.toLowerCase() === 'stop' ? null : text }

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
