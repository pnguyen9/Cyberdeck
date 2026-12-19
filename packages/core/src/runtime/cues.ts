import type { StageCommand } from '../format/storyFormat'

/** An effect played once as it is reached, leaving nothing on stage. */
export type Cue = Extract<StageCommand, { type: 'sound' | 'voice' | 'video' | 'shake' | 'flash' }>

export const CUE_TYPES: ReadonlySet<StageCommand['type']> = new Set(['sound', 'voice', 'video', 'shake', 'flash'])
