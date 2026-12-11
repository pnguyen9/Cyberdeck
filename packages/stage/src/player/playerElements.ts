import type { StageAnimation } from './stageEffects'

/** A video element, as far as the player starts it. */
export type PlayableVideo = Pick<HTMLVideoElement, 'volume' | 'muted' | 'play'>

/** What the player does to its own elements beyond rendering them: the stage's effects and its videos. */
export interface PlayerElementsPort {
    /** Plays an animation over the element, leaving it as it was once done. */
    animate: (element: Pick<HTMLElement, 'animate'>, animation: StageAnimation) => void
    /**
     * Starts a video at a volume from 0 to 1. A browser that refuses to play sound before a click plays
     * it muted, so that it still plays. Rejects when it cannot play at all.
     */
    playVideo: (video: PlayableVideo, volume: number) => Promise<void>
}
