import type { PlayerElementsPort } from '../player/playerElements'

/** The player's elements as the browser animates and plays them. */
export const browserPlayerElements: PlayerElementsPort = {
    animate: (element, animation) => element.animate(animation.keyframes, animation.options).finished.then(
        () => undefined,
        () => undefined,
    ),
    playVideo: (video, volume) => {
        video.volume = volume
        return video.play().catch(() => {
            video.muted = true
            return video.play()
        })
    },
    playMusic: (music, url) => {
        if (url === null) {
            music.pause()
            return
        }

        if (music.src !== url) {
            music.src = url
        }
        music.play().catch(() => undefined)
    },
}
