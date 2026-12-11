import type { PlayerElementsPort } from '../player/playerElements'

/** The player's elements as the browser animates and plays them. */
export const browserPlayerElements: PlayerElementsPort = {
    animate: (element, animation) => {
        element.animate(animation.keyframes, animation.options)
    },
    playVideo: (video, volume) => {
        video.volume = volume
        return video.play().catch(() => {
            video.muted = true
            return video.play()
        })
    },
}
