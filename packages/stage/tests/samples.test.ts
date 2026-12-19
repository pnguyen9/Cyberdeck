import { required } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { sampleInLanguage, sampleScriptOf, sampleScriptPath, type SampleIndexEntry } from '../src/app/samples'
import { createSampleLoader } from '../src/platform/browserSampleLoader'
import { createFakeTimers } from './fakeTimers'

/** A page that does what a browser does with a script: runs it, or fails it, when it is inserted. */
function fakePage(
    onInsert: (
        script: { src: string; onload: () => void; onerror: () => void },
        callbacks: Record<string, (...given: string[]) => void>,
    ) => void,
) {
    const callbacks: Record<string, (...given: string[]) => void> = {}
    const inserted: Array<{ src: string; removed: boolean }> = []
    const page = {
        defaultView: callbacks,
        baseURI: 'http://localhost/app/',
        createElement: () => {
            const script = { src: '', removed: false, onload: () => {}, onerror: () => {}, remove() { this.removed = true } }

            inserted.push(script)
            return script
        },
        head: { append: (script: Parameters<typeof onInsert>[0]) => onInsert(script, callbacks) },
    }

    return { page: page as unknown as Document, inserted }
}

const hash = 'a'.repeat(64)
const sample = { id: 'pairs', hash, script: sampleScriptPath('pairs', hash) }

/** A loader into `page`, on timers driven by hand. */
function loaderOf(page: Document, timeoutMilliseconds?: number) {
    const timers = createFakeTimers()

    return { load: createSampleLoader(page, timers.scheduler, timeoutMilliseconds), timers }
}

describe('loading a sample', () => {
    it('names the script after the start of the hash, and has it give the hash back', () => {
        expect(sample.script).toBe(`samples/pairs.${'a'.repeat(12)}.js`)
        expect(sampleScriptOf('pairs', hash, 'AAAA')).toBe(`window.cyberdeckSample("pairs", "${hash}", "AAAA")\n`)
    })

    it('gives the archive of the script that ran, and removes the script', async () => {
        const { page, inserted } = fakePage((script, callbacks) => {
            required(callbacks.cyberdeckSample, 'sample callback')('pairs', hash, btoa('PK'))
            script.onload()
        })

        expect([...await loaderOf(page).load(sample)]).toEqual([80, 75])
        expect(required(inserted[0], 'inserted script').src).toBe(`http://localhost/app/${sample.script}`)
        expect(required(inserted[0], 'inserted script').removed).toBe(true)
    })

    it('refuses a script of another release than the index’s', async () => {
        const { page } = fakePage((script, callbacks) => {
            required(callbacks.cyberdeckSample, 'sample callback')('pairs', 'b'.repeat(64), btoa('PK'))
            script.onload()
        })

        await expect(loaderOf(page).load(sample)).rejects.toThrow('not the release')
    })

    it('rejects a script that fails, or that gives nothing', async () => {
        await expect(loaderOf(fakePage(script => script.onerror()).page).load(sample)).rejects.toThrow('could not be loaded')
        await expect(loaderOf(fakePage(script => script.onload()).page).load(sample)).rejects.toThrow('gave no game')
    })

    it('gives the load under way to a second ask, and loads again after it ends', async () => {
        let inserts = 0
        const timers = createFakeTimers()
        const { page } = fakePage((script, callbacks) => {
            inserts += 1
            timers.scheduler.start(() => {
                required(callbacks.cyberdeckSample, 'sample callback')('pairs', hash, btoa('PK'))
                script.onload()
            }, 10)
        })
        const load = createSampleLoader(page, timers.scheduler)
        const first = load(sample)
        const second = load(sample)

        expect(second).toBe(first)
        await timers.pass(10)
        await first
        expect(inserts).toBe(1)
        const third = load(sample)

        await timers.pass(10)
        await third
        expect(inserts).toBe(2)
    })

    it('gives up after the time allowed, and removes the script', async () => {
        const { page, inserted } = fakePage(() => {})
        const { load, timers } = loaderOf(page, 1000)
        const loading = load(sample)
        const rejection = expect(loading).rejects.toThrow('took too long')

        await timers.pass(1000)
        await rejection
        expect(required(inserted[0], 'inserted script').removed).toBe(true)
        // It can be asked again.
        const again = load(sample)
        const second = expect(again).rejects.toThrow('took too long')

        await timers.pass(1000)
        await second
    })
})

describe('a sample on a shelf in a language', () => {
    const english: SampleIndexEntry = { id: 'week', name: 'Sakura Week', description: 'A school week.', hash, script: 'week.js', cover: null }

    it('shows its words in that language, keeping the English name when it has none there', () => {
        const translated = { ...english, inLanguages: { fr: { description: 'Une semaine de lycée.' } } }

        expect(sampleInLanguage(translated, 'fr')).toMatchObject({ id: 'week', name: 'Sakura Week', description: 'Une semaine de lycée.' })
        expect(sampleInLanguage({ ...english, inLanguages: { fr: { name: 'La Semaine', description: '…' } } }, 'fr').name).toBe('La Semaine')
    })

    it('shows the English words in a language it has none in', () => {
        expect(sampleInLanguage(english, 'fr')).toBe(english)
        expect(sampleInLanguage({ ...english, inLanguages: { fr: { description: '…' } } }, 'en').description).toBe('A school week.')
    })
})
