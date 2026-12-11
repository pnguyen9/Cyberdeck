import type { NextFrame, Scheduler } from '@cyberdeck/stage'
import { inject, provide, type InjectionKey } from 'vue'

/** The time the screens of Datajack count with, chosen by the application's root. */
export interface PageTime {
    /** The system's time in milliseconds, which the player may set. */
    now: () => number
    scheduler: Scheduler
    nextFrame: NextFrame
}

const PAGE_TIME: InjectionKey<PageTime> = Symbol('page time')

export function providePageTime(time: PageTime) {
    provide(PAGE_TIME, time)
}

/** The time the application's root provides, failing loudly when a screen runs outside it. */
export function usePageTime(): PageTime {
    const time = inject(PAGE_TIME)

    if (time === undefined) {
        throw new Error('No page time provided: a screen must be inside the application')
    }
    return time
}
