import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { useFullscreenPort } from '../app/fullscreen'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../textboxLayout'

/**
 * Whether the window fills the screen, kept up to date, and the way to switch. `onRefused` says what
 * to do when the browser refuses.
 */
export function useFullscreen(onRefused: () => void = () => undefined) {
    const fullscreen = useFullscreenPort()
    const isFullscreen = ref(fullscreen.isActive())
    const toggleFullscreen = () => {
        const change = fullscreen.isActive() ? fullscreen.exit() : fullscreen.enter()

        change.catch(onRefused)
    }
    let stopFollowing = () => {}

    onMounted(() => {
        stopFollowing = fullscreen.onChange(() => {
            isFullscreen.value = fullscreen.isActive()
        })
    })
    onBeforeUnmount(() => stopFollowing())
    return { isFullscreen, toggleFullscreen }
}

/** How much the stage is scaled to fit the element it is drawn in, whatever its size. */
export function useStageScale(viewport: Readonly<Ref<HTMLElement | null>>) {
    const stage = useFilledStage(viewport)

    return computed(() => stage.value.scale)
}

/**
 * The stage's scale, as `useStageScale` gives it, and the size, in stage pixels, that fills the
 * whole element: wider or taller than a game's stage when the element's shape differs.
 */
export function useFilledStage(viewport: Readonly<Ref<HTMLElement | null>>) {
    const filled = ref({ scale: 1, width: STAGE_WIDTH, height: STAGE_HEIGHT })
    const observer = new ResizeObserver(([entry]) => {
        if (entry !== undefined) {
            const { width, height } = entry.contentRect
            const scale = Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT)

            filled.value =
                scale > 0 ? { scale, width: width / scale, height: height / scale } : { scale, width: STAGE_WIDTH, height: STAGE_HEIGHT }
        }
    })

    onMounted(() => {
        if (viewport.value !== null) {
            observer.observe(viewport.value)
        }
    })
    onBeforeUnmount(() => observer.disconnect())
    return filled
}
