/**
 * The samples built into both applications. Each is a classic script, `samples/<id>.<hash>.js`, which
 * hands its game archive to a function of the page once the page inserts it. A classic script loads
 * from a double-clicked file, a web server and an Electron window alike, while `fetch` would be
 * refused on `file://`. The hash is in the name so that no cache can serve a script of another
 * release. `sampleBuild.ts` writes the scripts and the index. This file is what the page and the
 * build share.
 */

/** A sample's name and description in another language than English: the name stays when it reads the same there. */
export interface SampleShelfWords {
    name?: string
    description: string
}

/** What the index says of each sample: all the shelves show before one is picked. */
export interface SampleIndexEntry {
    id: string
    /** In English, like the description. */
    name: string
    description: string
    /** The sample's words in other languages, by language code (`fr`); a language missing shows the English ones. */
    inLanguages?: Readonly<Partial<Record<string, SampleShelfWords>>>
    /** SHA-256 of the game as exported, without its date of export, in hexadecimal: what "the same content" means. */
    hash: string
    /** The sample's script, relative to the page. Its name holds the start of the hash. */
    script: string
    /** The cover's file, relative to the page. Null for a sample without one. */
    cover: string | null
}

/** The sample as the shelves show it in `language`: its own name and description there, when it has them. */
export function sampleInLanguage(sample: SampleIndexEntry, language: string): SampleIndexEntry {
    const words = sample.inLanguages?.[language]

    return words === undefined ? sample : { ...sample, name: words.name ?? sample.name, description: words.description }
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
