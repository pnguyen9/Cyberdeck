import type { StageHandler } from './stageInstruction'

const readTextMode: StageHandler = ({ text }) => {
    const mode = text.toLowerCase()

    return mode === 'full' || mode === 'box' ? { type: 'textMode', mode } : null
}

const readClear: StageHandler = ({ text }) => text === '' ? { type: 'clear' } : null

/** As written, commas included: the words players read when the game runs out of chapters. */
const readContinued: StageHandler = ({ directive, text }) => {
    const written = (directive.written ?? text).trim()

    return written === '' ? null : { type: 'continued', text: written.toLowerCase() === 'none' ? null : written }
}

/** As written, commas included: the name of the place heading the text box, or `none` for no heading. */
const readPlace: StageHandler = ({ directive, text }) => {
    const written = (directive.written ?? text).trim()

    return written === '' ? null : { type: 'place', name: written.toLowerCase() === 'none' ? null : written }
}

/** `[check party]`: nothing after it. */
const readCheckParty: StageHandler = ({ text }) => text === '' ? { type: 'checkParty' } : null

/** `on` (or nothing), `off`, or `until an ending`. */
function lockHandler(type: 'gameMode' | 'noGoingBack'): StageHandler {
    return ({ text }) => {
        const mode = text.toLowerCase().replace(/\s+/g, ' ')

        if (mode === '' || mode === 'on') {
            return { type, on: true }
        }

        if (mode === 'off') {
            return { type, on: false }
        }
        return mode === 'until an ending' ? { type, on: true, untilEnding: true } : null
    }
}

/** How the text is shown and what players may do, by directive name. */
export const MODE_HANDLERS: Readonly<Record<string, StageHandler>> = {
    'text': readTextMode,
    'clear': readClear,
    'to be continued': readContinued,
    'place': readPlace,
    'check party': readCheckParty,
    'game mode': lockHandler('gameMode'),
    'no going back': lockHandler('noGoingBack'),
}
