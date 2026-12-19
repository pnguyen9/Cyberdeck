import type { StageAnimation } from './stageEffects'

/** A video element, as far as the player starts it. */
export type PlayableVideo = Pick<HTMLVideoElement, 'volume' | 'muted' | 'play'>

/** An audio element, as far as the player plays its music. */
export type PlayableMusic = Pick<HTMLAudioElement, 'src' | 'loop' | 'currentTime' | 'play' | 'pause'>

/** What the player does to its own elements beyond rendering them: the stage's movements, its videos and its music. */
export interface PlayerElementsPort {
    /**
     * Plays an animation over the element, leaving it as it was once done. Resolves once the animation
     * ends, finished or called off.
     */
    animate: (element: Pick<HTMLElement, 'animate'>, animation: StageAnimation) => Promise<void>
    /**
     * Starts a video at a volume from 0 to 1. A browser that refuses to play sound before a click plays
     * it muted, so that it still plays. Rejects when it cannot play at all.
     */
    playVideo: (video: PlayableVideo, volume: number) => Promise<void>
    /**
     * Plays a track on the element, in a loop or once, going on where it is when that track in a loop is already the
     * element's; a track played once starts from its beginning. Null pauses it. A browser that refuses to play before a
     * click is left at that: the next track tries again.
     */
    playMusic: (music: PlayableMusic, url: string | null, isOnce: boolean) => void
}
