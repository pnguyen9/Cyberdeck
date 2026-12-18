/**
 * The samples built into both applications. Each is a classic script, `samples/<id>.<hash>.js`, which
 * hands its game archive to a function of the page once the page inserts it. A classic script loads
 * from a double-clicked file, a web server and an Electron window alike, while `fetch` would be
 * refused on `file://`. The hash is in the name so that no cache can serve a script of another
 * release. `sampleBuild.ts` writes the scripts and the index. This file is what the page and the
 * build share.
 */

/** What the index says of each sample: all the shelves show before one is picked. */
export interface SampleIndexEntry {
    id: string
    name: string
    description: string
    /** SHA-256 of the game as exported, without its date of export, in hexadecimal: what "the same content" means. */
    hash: string
    /** The sample's script, relative to the page. Its name holds the start of the hash. */
    script: string
    /** The cover's file, relative to the page. Null for a sample without one. */
    cover: string | null
}

/** The name of the page's function a sample's script calls with its archive. */
export const SAMPLE_CALLBACK = 'cyberdeckSample'

/** The identifier of a sample's game, in Datajack's library and as a Cyberdeck project made from it is named after. */
export const sampleGameId = (sampleId: string) => `sample-${sampleId}`

/** The folder of the built-in samples' scripts and covers, relative to the page; the service worker reads it too. */
export const SAMPLES_FOLDER = 'samples/'

export const sampleScriptPath = (sampleId: string, hash: string) => `${SAMPLES_FOLDER}${sampleId}.${hash.slice(0, 12)}.js`

/** The script of a sample: its hash and its archive in base64, given to the page's function. */
export const sampleScriptOf = (sampleId: string, hash: string, base64: string) =>
    `window.${SAMPLE_CALLBACK}(${JSON.stringify(sampleId)}, ${JSON.stringify(hash)}, ${JSON.stringify(base64)})\n`

/**
 * Loads a sample's game archive by inserting its script. Rejects when the script:
 * - cannot be loaded, such as offline the first time;
 * - gives nothing;
 * - gives another release than the index's;
 * - takes too long.
 */
export type SampleLoader = (sample: Pick<SampleIndexEntry, 'id' | 'hash' | 'script'>) => Promise<Uint8Array<ArrayBuffer>>
