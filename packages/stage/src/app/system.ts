import { inject, provide, type InjectionKey } from 'vue'

/** The kind of system the application runs on, as far as the screens tell it: the Ctrl key's name, where files are kept. */
export type OperatingSystem = 'mac' | 'windows' | 'other'

/** The system a browser's user agent names. */
export function operatingSystemOf(userAgent: string): OperatingSystem {
    return userAgent.includes('Windows') ? 'windows' : userAgent.includes('Mac') ? 'mac' : 'other'
}

/** What the application reads of the system it runs on. */
export interface SystemFacts {
    operatingSystem: OperatingSystem
    /** The languages the system is set to, preferred first, read each time: they may change while the page is open. */
    languages: () => readonly string[]
}

const SYSTEM_FACTS: InjectionKey<SystemFacts> = Symbol('system facts')

/** Given once at the application's root, by `provideApp`. */
export function provideSystemFacts(facts: SystemFacts) {
    provide(SYSTEM_FACTS, facts)
}

/** The facts the application's root provides, failing loudly when read outside it. */
export function useSystemFacts(): SystemFacts {
    const facts = inject(SYSTEM_FACTS)

    if (facts === undefined) {
        throw new Error('No system facts provided: a screen must be inside the application')
    }
    return facts
}
