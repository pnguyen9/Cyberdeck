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
    playMusic: (music, url, isOnce) => {
        if (url === null) {
            music.pause()
            return
        }
        music.loop = !isOnce

        if (music.src !== url) {
            music.src = url
        } else if (isOnce) {
            music.currentTime = 0
        }
        music.play().catch(() => undefined)
    },
}
