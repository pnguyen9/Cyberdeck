import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
    createGameArchive,
    previewImport,
    readGameArchive,
    required,
    type ChapterDocument,
    type Environment,
    type PageLayout,
} from '@cyberdeck/core'
import { createNewProject, memoryProjectStore, OpenProject, storyWords } from '@cyberdeck/cyberdeck/sampleBuilding'
import { sampleGameId, type SampleIndexEntry } from '@cyberdeck/stage/samples'
import { withStableIds, type PreviousNames } from './stableIds'
import { FALLBACK_WIDTH, GEORGIA_WIDTHS } from './textWidths'

/** A sample of docs/sample: where its files are, and how the shelves present it. */
export interface SampleSource {
    /** What its files, its built script and its project are named after: `knee-deep`. */
    id: string
    /** The folder of docs/sample holding `<id>.txt`, `<id>-assets.zip` and, for a sample with renamed entries, `previous-names.json`. */
    folder: string
    name: string
    description: string
    /** The name and description the shelves show in other languages than English, by language code. */
    inLanguages?: SampleIndexEntry['inLanguages']
    /**
     * The languages the sample is translated into, each a text beside its own, `<id>.<language>.txt`, laid over the story
     * as an author imports a translation: `['fr']`.
     */
    translations?: readonly string[]
    /**
     * Entries renamed after a release, which keep the identifier of their earlier name, so that saves made before still
     * find their values. `buildSample` reads them from the sample's `previous-names.json`, when it has one.
     */
    previousNames?: PreviousNames
}

/** The file beside a sample's text listing its entries' earlier names (`PreviousNames`). */
const PREVIOUS_NAMES_FILE = 'previous-names.json'

export const SAMPLES: readonly SampleSource[] = [
    {
        id: 'sakura-week',
        folder: 'sakura-week',
        name: 'Sakura Week',
        translations: ['fr'],
        description:
      'A school week in April, five days before the cherry blossom festival: friends to make, a job to choose, and an evening under the lanterns. Many choices, several endings.',
        inLanguages: {
            fr: {
                description:
          'Une semaine de lycée en avril, cinq jours avant le festival des cerisiers en fleur\u00a0: des amitiés à nouer, un rôle à choisir et une soirée sous les lanternes. Beaucoup de choix, plusieurs fins.',
            },
        },
    },
    {
        id: 'knee-deep',
        folder: 'knee-deep',
        name: 'Knee-Deep',
        description:
      'A humorous dungeon crawl with a very small hero, a very large debt to a tavern keeper, and a Delve that keeps changing its mind. Fights, shops, bargains, bosses and endings that the next game remembers.',
    },
    {
        id: 'candlewick',
        folder: 'candlewick',
        name: 'The Candlewick Undercroft',
        translations: ['fr'],
        description:
      'A dungeon crawl in the old style: three adventurers and a lost lamplighter to find, a street of shops above, two floors of cellars below walked square by square by the light of a candle that burns down, a riddle door, and fights in which each picks a move and the quickest acts first.',
        inLanguages: {
            fr: {
                name: 'Les Caves de la ruelle des Mèches',
                description:
          'Une exploration de donjon à l’ancienne\u00a0: trois aventuriers et un allumeur de réverbères perdu à retrouver, une ruelle de boutiques en haut, deux étages de caves en bas, parcourus case par case à la lueur d’une bougie qui se consume, une porte à énigme, et des combats où chacun choisit son action et où le plus rapide agit le premier.',
            },
        },
    },
    {
        id: 'battle',
        folder: 'minigames/battle',
        name: 'Battle',
        description:
      'A minigame: two creatures in an arena, with fire, leaf and water special moves, guards and potions. A single duel or three in a row.',
    },
    {
        id: 'cellar',
        folder: 'minigames/cellar',
        name: 'Cellar',
        description:
      'A minigame: Hollin Farm at dusk, where something drinks the cider, a farmyard of three buildings, then the cider cellar to walk square by square, a key to find and an iron door to open.',
    },
    {
        id: 'blackjack',
        folder: 'minigames/blackjack',
        name: 'Blackjack',
        description:
      'A minigame: cards against the dealer, with a shoe of one to eight decks, hitting, standing, doubling and a purse that is kept from one game to the next.',
    },
    {
        id: 'minesweeper',
        folder: 'minigames/minesweeper',
        name: 'Minesweeper',
        description: 'A minigame: a grid with hidden mines, numbers to read and flags to plant.',
    },
    {
        id: 'pairs',
        folder: 'minigames/pairs',
        name: 'Pairs',
        description: 'A minigame: sixteen tiles face down, eight pairs of animals to find, and a count of the turns it took.',
    },
    {
        id: 'riddles',
        folder: 'minigames/riddles',
        name: 'Riddles',
        description: 'A minigame: a sphinx, two riddles to answer in your own words, and a pass code for your next visit.',
    },
    {
        id: 'rock-paper-scissors',
        folder: 'minigames/rock-paper-scissors',
        name: 'Rock, paper, scissors',
        description: 'A minigame: the oldest duel there is, played against a computer that may or may not be cheating.',
    },
    {
        id: 'virtual-pet',
        folder: 'minigames/virtual-pet',
        name: 'Virtual pet',
        description: 'A minigame: Pip needs feeding, play, petting and sleep, and notices the time of day you come to visit.',
    },
]

/** A sample as the shelves hold it. */
export interface BuiltSample {
    id: string
    name: string
    description: string
    /** The name and description in other languages, by language code: none for a sample described in English only. */
    inLanguages: NonNullable<SampleIndexEntry['inLanguages']>
    /** SHA-256 of the exported game, without its date of export, in hexadecimal: what "the same content" means. */
    hash: string
    /** The game archive, as Datajack installs it and Cyberdeck makes a project from it. */
    archive: Uint8Array<ArrayBuffer>
    /** The game's cover file, if it has one. */
    cover: { fileName: string; bytes: Uint8Array<ArrayBuffer> } | null
}

/** How wide the pages may run: the text box of the stage, measured by the width of each character in Georgia. */
const PAGE_LAYOUT: PageLayout = {
    lineWidth: 1520 - 22,
    maxLines: 2,
    measureText: text => Array.from(text).reduce((total, character) => total + (GEORGIA_WIDTHS[character] ?? FALLBACK_WIDTH), 0),
}

/**
 * The date written in the documents the importer makes. A fixed one, so that building twice gives the
 * same game but for its date of export: that, and only that, tells two releases of one content apart.
 */
const MADE_AT = '2026-01-01T00:00:00.000Z'

/**
 * Identifiers made of the sample's name and a count, as the importer asks for them; `withStableIds`
 * then replaces them by ones that last. The first is the project's.
 */
export function sampleEnvironment(id: string): Environment {
    let count = 0

    return {
        createId: () => {
            count += 1
            return count === 1 ? sampleGameId(id) : `${sampleGameId(id)}-${String(count)}`
        },
        now: () => MADE_AT,
    }
}

/** Lays a text in another language over the story, as the Import tab does: against the documents in that language. */
async function importTranslation(open: OpenProject, source: SampleSource, text: string) {
    const language = previewImport(text, open.project, PAGE_LAYOUT).language
    const documents = open.documentsIn(language)
    const preview = previewImport(text, open.project, PAGE_LAYOUT, {
        language,
        scenes: documents.filter(document => open.project.sceneOrder.includes(document.id)),
        places: { documents, words: storyWords.en },
    })

    if (preview.problems.length > 0) {
        throw new Error(`The ${language} text of the sample ${source.id} does not import: ${JSON.stringify(preview.problems)}`)
    }
    await open.importText(preview, { type: 'newChapters' }, `${source.id}.${language}.txt`)
}

/** What "the same content" means: the game as exported, but for the date it was exported on (its files by their hashes). */
export async function contentHash(archive: Uint8Array<ArrayBuffer>): Promise<string> {
    const { manifest, chapters, scenes } = await readGameArchive(archive)

    return createHash('sha256').update(JSON.stringify({ manifest: { ...manifest, exportedAt: '' }, chapters, scenes })).digest('hex')
}

/**
 * Makes a sample's game as an author would in Cyberdeck: the text imported, the zip of files added, a
 * description written, then exported, with identifiers that stay the same when the text is edited.
 * `exportedAt` is the build's time, so that an archive installed over an older one is always the newer export.
 */
export function buildSample(source: SampleSource, samplesFolder: string, exportedAt: Date): Promise<BuiltSample> {
    const text = readFileSync(join(samplesFolder, source.folder, `${source.id}.txt`), 'utf8')
    const assets = readFileSync(join(samplesFolder, source.folder, `${source.id}-assets.zip`))
    const previousNamesPath = join(samplesFolder, source.folder, PREVIOUS_NAMES_FILE)
    const withPreviousNames = existsSync(previousNamesPath)
        ? { ...source, previousNames: JSON.parse(readFileSync(previousNamesPath, 'utf8')) as PreviousNames }
        : source

    const translations = (source.translations ?? []).map(language => readFileSync(join(samplesFolder, source.folder, `${source.id}.${language}.txt`), 'utf8'))

    return buildSampleFrom(withPreviousNames, text, new Uint8Array(assets), exportedAt, translations)
}

/**
 * `buildSample` for a text and a zip given: what the samples' own files are read into, and what the tests edit. Each of
 * `translations` is a whole text in another language, laid over the story's chapters by their place.
 */
export async function buildSampleFrom(
    source: SampleSource,
    text: string,
    assets: Uint8Array<ArrayBuffer>,
    exportedAt: Date,
    translations: readonly string[] = [],
): Promise<BuiltSample> {
    const memory = memoryProjectStore()
    const environment = sampleEnvironment(source.id)
    const created = await createNewProject(memory.store, source.name, 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)
    const preview = previewImport(text, open.project, PAGE_LAYOUT)

    if (preview.problems.length > 0) {
        throw new Error(`The sample ${source.id} does not import: ${JSON.stringify(preview.problems)}`)
    }
    await open.importText(preview, { type: 'newChapters' }, `${source.id}.txt`)

    for (const translation of translations) {
        await importTranslation(open, source, translation)
    }
    await open.addFiles([{ name: `${source.id}-assets.zip`, mediaType: 'application/zip', bytes: assets }])
    // The shelf's words in other languages are the game's own there too: what its library card shows once installed.
    const inLanguages = Object.fromEntries(Object.entries(source.inLanguages ?? {})
        .flatMap(([language, words]) => words === undefined ? [] : [[language, words]]))

    await open.updateDetails({ description: source.description, ...(Object.keys(inLanguages).length === 0 ? {} : { inLanguages }) })
    const documents = (await memory.store.readChapters(open.project.id)) as ChapterDocument[]
    const stable = withStableIds(open.project, documents, source.previousNames)
    const archive = await createGameArchive({
        project: stable.project,
        chapters: stable.documents,
        includedChapterIds: stable.project.chapterOrder,
        readAsset: asset => memory.store.readAsset(open.project.id, required(stable.assetIds.get(asset.id), 'renamed asset')),
        release: '1.0',
        exportedAt,
    })
    const coverAsset = open.project.assets.find(asset => asset.id === open.project.details.coverAssetId)
    const cover = coverAsset === undefined
        ? null
        : { fileName: coverAsset.fileName, bytes: await memory.store.readAsset(open.project.id, coverAsset.id) }

    return {
        id: source.id,
        name: source.name,
        description: source.description,
        inLanguages: source.inLanguages ?? {},
        hash: await contentHash(archive),
        archive,
        cover,
    }
}
