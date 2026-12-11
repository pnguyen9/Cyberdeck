import { describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { listenToPageKeys, type PageKeyOptions, type PageKeys } from '../src/app/pageKeys'

/** Keys pressed on a page in memory: `press` hands a key to the listeners, those before the page first. */
function fakePageKeys() {
    const listeners: { press: (event: KeyboardEvent) => void; options: PageKeyOptions | undefined }[] = []
    const keys: PageKeys = {
        listen: (press, options) => {
            const listener = { press, options }

            listeners.push(listener)
            return () => listeners.splice(listeners.indexOf(listener), 1)
        },
    }
    const press = (code: string) => {
        const event = { code } as KeyboardEvent
        const ordered = [...listeners].sort((one, other) => Number(other.options?.beforePage === true) - Number(one.options?.beforePage === true))

        ordered.forEach(listener => listener.press(event))
    }

    return { keys, listeners, press }
}

describe('the keys of the page', () => {
    it('reach a listener until its scope ends, those asked before the page first', () => {
        const { keys, listeners, press } = fakePageKeys()
        const heard: string[] = []

        const scope = effectScope()

        scope.run(() => {
            listenToPageKeys(keys, event => heard.push(`after ${event.code}`))
            listenToPageKeys(keys, event => heard.push(`before ${event.code}`), { beforePage: true })
        })
        press('Escape')
        expect(heard).toEqual(['before Escape', 'after Escape'])
        scope.stop()
        expect(listeners).toEqual([])
    })
})
