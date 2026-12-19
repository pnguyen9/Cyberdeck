import type { StageCommand } from '../format/storyFormat'

/** An effect played once as it is reached, leaving nothing on stage. */
export type Cue = Extract<StageCommand, { type: 'sound' | 'voice' | 'video' | 'shake' | 'flash' | 'checkParty' }>

export const CUE_TYPES: ReadonlySet<StageCommand['type']> = new Set(['sound', 'voice', 'video', 'shake', 'flash', 'checkParty'])

/** The tags before a page's text: those played on arriving, up to the first `[wait]`, and those it holds back. */
export function splitAtFirstWait(commands: readonly StageCommand[]): {
    untilWait: readonly StageCommand[]
    afterWait: readonly StageCommand[]
} {
    const waitAt = commands.findIndex(command => command.type === 'wait')

    return waitAt === -1
        ? { untilWait: commands, afterWait: [] }
        : { untilWait: commands.slice(0, waitAt + 1), afterWait: commands.slice(waitAt + 1) }
}
