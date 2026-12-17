import { SAMPLE_CALLBACK, type SampleLoader } from '../app/samples'
import type { Scheduler } from '../ports/timers'

type Callback = (sampleId: string, hash: string, base64: string) => void

function bytesOfBase64(base64: string): Uint8Array<ArrayBuffer> {
    const text = atob(base64)
    const bytes = new Uint8Array(text.length)

    for (let index = 0; index < text.length; index++) {
        bytes[index] = text.charCodeAt(index)
    }
    return bytes
}

/** Long enough for the biggest sample, about 10 MB, on a slow connection. */
export const SAMPLE_LOAD_TIMEOUT_MILLISECONDS = 120_000

/** The loader of the samples into `page`, one per application: the page has one function for the scripts to call. */
export function createSampleLoader(
    page: Document,
    scheduler: Scheduler,
    timeoutMilliseconds = SAMPLE_LOAD_TIMEOUT_MILLISECONDS,
): SampleLoader {
    /** What a script inserted waits for: the hash it must give, and what to do with the archive or the failure. */
    const waiting = new Map<string, { hash: string; settle: (result: Uint8Array<ArrayBuffer> | Error) => void }>()
    /** The loads under way, by sample: asking again for a sample being loaded gives the same promise. */
    const loading = new Map<string, Promise<Uint8Array<ArrayBuffer>>>()

    return sample => {
        const inFlight = loading.get(sample.id)

        if (inFlight !== undefined) {
            return inFlight
        }
        const callbacks = page.defaultView as unknown as Record<string, Callback | undefined>

        callbacks[SAMPLE_CALLBACK] = (loadedId, hash, base64) => {
            const wanted = waiting.get(loadedId)

            wanted?.settle(hash === wanted.hash ? bytesOfBase64(base64) : new Error(`The sample ${loadedId} is not the release this page lists`))
        }
        const promise = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
            const script = page.createElement('script')
            const timer = scheduler.start(() => settle(new Error(`The sample ${sample.id} took too long to load`)), timeoutMilliseconds)

            function settle(result: Uint8Array<ArrayBuffer> | Error) {
                timer.cancel()
                waiting.delete(sample.id)
                script.remove()

                if (result instanceof Error) {
                    reject(result)
                } else {
                    resolve(result)
                }
            }
            waiting.set(sample.id, { hash: sample.hash, settle })
            script.onerror = () => settle(new Error(`The sample ${sample.id} could not be loaded`))
            script.onload = () => {
                // The script has run: if it gave nothing, nothing is coming.
                if (waiting.has(sample.id)) {
                    settle(new Error(`The sample ${sample.id} gave no game`))
                }
            }
            script.src = new URL(sample.script, page.baseURI).href
            page.head.append(script)
        })

        loading.set(sample.id, promise)
        const forget = () => loading.delete(sample.id)

        promise.then(forget, forget)
        return promise
    }
}
