import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { useFullscreenPort } from '../app/fullscreen'
import { useObservedSize } from '../app/observedSize'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../shared/textboxLayout'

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

/** The stage's scale and the size that fills an element, in stage pixels. */
export interface FilledStage {
    scale: number
    width: number
    height: number
}

const UNSCALED_STAGE: FilledStage = { scale: 1, width: STAGE_WIDTH, height: STAGE_HEIGHT }

/** The stage filling an element of `width` by `height` pixels. An element without a size scales it to 0, at the game's own size. */
export function filledStage(width: number, height: number): FilledStage {
    const scale = Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT)

    return scale > 0 ? { scale, width: width / scale, height: height / scale } : { ...UNSCALED_STAGE, scale }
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
    const size = useObservedSize(viewport)

    return computed(() => size.value === null ? UNSCALED_STAGE : filledStage(size.value.contentWidth, size.value.contentHeight))
}
