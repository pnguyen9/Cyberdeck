import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { PlayerStep } from '@cyberdeck/core'
import type { Messages } from '../i18n/messages'

export interface PlaceHeadingDependencies {
    step: () => PlayerStep
    /** The place the text last named, `[place: School rooftop]`, null for none. */
    stagePlace: () => string | null
    /** The place's name during a walk and the scenes it plays, null outside a walk. */
    walkPlace: () => string | null
    messages: () => Pick<Messages['player'], 'walkPlace'>
}

export interface PlaceHeading {
    /** The place heading the text box: the walk's during a walk, else the one the text named. Null for none. */
    readonly heading: ComputedRef<string | null>
    /** For screen readers, at the stop where the place changed: its name, else nothing. */
    readonly news: Readonly<Ref<string>>
}

/** The place heading the text box, `[place: …]` or a dungeon's name during a walk, and its name told as it changes. */
export function usePlaceHeading(dependencies: PlaceHeadingDependencies): PlaceHeading {
    const heading = computed(() => dependencies.walkPlace() ?? dependencies.stagePlace())
    const news = ref('')
    let heardPlace: string | null = null

    // Read at each new stop: the place a stop's staging names is told with that stop.
    watch(dependencies.step, () => {
        const place = heading.value

        news.value = place !== null && place !== heardPlace ? dependencies.messages().walkPlace({ place }) : ''
        heardPlace = place
    }, { immediate: true, flush: 'sync' })

    return { heading, news }
}
