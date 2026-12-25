import {
    flattenStoredNodes,
    indexNames,
    nameWarnings,
    nodeIdsIn,
    playPlacesOf,
    readGameArchive,
    required,
    storyFlow,
    StoryRuntime,
    writeZip,
    type ChapterDocument,
} from '@cyberdeck/core'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildSample, buildSampleFrom, SAMPLES } from '../../../../scripts/samples/sampleArchives'

const samplesFolder = join(import.meta.dirname, '..', '..', '..', '..', 'docs', 'sample')
const source = required(SAMPLES.find(sample => sample.id === 'pairs'))

describe('the samples built', () => {
    it('give the same identifiers each time, and the exported date the build gives', async () => {
        const first = await buildSample(source, samplesFolder, new Date('2026-11-17T10:00:00Z'))
        const second = await buildSample(source, samplesFolder, new Date('2026-11-18T10:00:00Z'))
        const [one, two] = await Promise.all([readGameArchive(first.archive), readGameArchive(second.archive)])

        expect(one.manifest.project.id).toBe('sample-pairs')
        expect(one.manifest.project.id).toBe(two.manifest.project.id)
        expect(one.manifest.chapters.map(chapter => chapter.id)).toEqual(two.manifest.chapters.map(chapter => chapter.id))
        expect(Object.keys(one.manifest.assetFiles)).toEqual(Object.keys(two.manifest.assetFiles))
        expect(one.manifest.exportedAt).toBe('2026-11-17T10:00:00.000Z')
        expect(two.manifest.exportedAt).toBe('2026-11-18T10:00:00.000Z')
        expect(first.hash).toBe(second.hash)
        expect(one.manifest.project.details.description).toBe(source.description)
        expect(first.cover?.fileName).toBe('cover.svg')
    })

    it('are made of text and files that import without a problem, every one', async () => {
        for (const sample of SAMPLES) {
            const built = await buildSample(sample, samplesFolder, new Date('2026-11-17T10:00:00Z'))
            const archive = await readGameArchive(built.archive)

            expect(archive.manifest.project.name).toBe(sample.name)
            expect(archive.chapters.length).toBeGreaterThan(0)
            // Opened in the editor, a sample is an example to follow: its Index points at nothing, its scenes all are played.
            const { project } = archive.manifest
            const documents = [...archive.chapters, ...archive.scenes]
            const flow = storyFlow(archive.chapters, archive.scenes)
            const warnings = nameWarnings(indexNames(project, documents), project, flow)

            expect(warnings.map(warning => `${sample.id}: ${warning.name.name} ${warning.valueName ?? ''} ${warning.code}`)).toEqual([])
            expect(archive.scenes.filter(scene => playPlacesOf(project, documents, scene.id).length === 0).map(scene => scene.title)).toEqual([])
            expect(flow.unreachableIds.size).toBe(0)
            // Rock, paper, scissors and Riddles are the samples without a cover.
            expect(built.cover === null).toBe(['rock-paper-scissors', 'riddles'].includes(sample.id))
        }
    }, 120_000)

    it('carry their words in French: Sakura Week\'s description and the Journal\'s names', async () => {
        const sakuraWeek = required(SAMPLES.find(sample => sample.id === 'sakura-week'))
        const built = await buildSample(sakuraWeek, samplesFolder, new Date('2026-11-17T10:00:00Z'))
        const { project } = (await readGameArchive(built.archive)).manifest
        const bonds = ['MikaBond', 'SotaBond', 'HayashiBond', 'MochiBond']
        const idsByName = new Map(project.counters.map(counter => [counter.name, counter.id]))

        expect(project.details.inLanguages?.fr?.description).toBe(sakuraWeek.inLanguages?.fr?.description)
        expect(bonds.map(name => project.shown.names?.[required(idsByName.get(name))]?.fr)).toEqual([
            'Complicité avec Mika', 'Complicité avec Sota', 'Complicité avec Hayashi', 'Complicité avec Mochi',
        ])
    }, 60_000)

    it('share their node identifiers between languages: what is played of Sakura Week in French counts in English', async () => {
        const sakuraWeek = required(SAMPLES.find(sample => sample.id === 'sakura-week'))
        const built = await buildSample(sakuraWeek, samplesFolder, new Date('2026-11-17T10:00:00Z'))
        const { chapters, scenes } = await readGameArchive(built.archive)

        for (const document of [...chapters, ...scenes]) {
            const french = new Set(nodeIdsIn(required(document.translations?.fr).nodes))

            // French needs a few more pages here and there: those are its own.
            expect(nodeIdsIn(document.nodes).filter(id => !french.has(id))).toEqual([])
        }
    }, 60_000)

    it('carry their words in French: the Candlewick\'s foes', async () => {
        const candlewick = required(SAMPLES.find(sample => sample.id === 'candlewick'))
        const built = await buildSample(candlewick, samplesFolder, new Date('2026-11-17T10:00:00Z'))
        const { project } = (await readGameArchive(built.archive)).manifest
        const aim = required(project.decisions.find(decision => decision.name === 'Aim'))
        const frenchOf = (name: string) => aim.values.find(value => value.name === name)?.shownAs?.fr

        expect(project.details.inLanguages?.fr?.name).toBe('Les Caves de la ruelle des Mèches')
        expect(['Rat A', 'Moth', 'Mother', 'Sprite B', 'Warden', 'Bat C', 'Beetle', 'Grub A', 'Wick'].map(frenchOf)).toEqual([
            'le rat A', 'la teigne', 'la Mère-Teigne', 'le lutin B', 'le Gardien', 'la chauve-souris C', 'le scarabée', 'la larve A', 'le feu follet',
        ])
    }, 60_000)

    it('share their node identifiers between languages: what is played of the Candlewick in French counts in English', async () => {
        const candlewick = required(SAMPLES.find(sample => sample.id === 'candlewick'))
        const built = await buildSample(candlewick, samplesFolder, new Date('2026-11-17T10:00:00Z'))
        const { chapters, scenes } = await readGameArchive(built.archive)

        for (const document of [...chapters, ...scenes]) {
            const french = new Set(nodeIdsIn(required(document.translations?.fr).nodes))

            expect(nodeIdsIn(document.nodes).filter(id => !french.has(id))).toEqual([])
        }
    }, 60_000)
})

describe('the identifiers of a sample', () => {
    const story = (extra: string) => `[import: story en]

[decision: Which = Left | Right]

# First
A line in the first chapter.
${extra}Another line in the first chapter.

# Second
Same line.
[choice: Which]
> Left = Left
> Right = Right
[if: Which is Left]
Left it is.
[else]
Right it is.
[end]
Same line.

# Third
Nothing changes here.
`
    const made = async (text: string) => {
        const empty = await writeZip([], new Date('2026-01-01T00:00:00Z'))
        const built = await buildSampleFrom(
            { id: 'tiny', folder: '', name: 'Tiny', description: 'A tiny story.' },
            text,
            empty,
            new Date('2026-11-17T10:00:00Z'),
        )

        return readGameArchive(built.archive)
    }
    const idsOf = (chapter: ChapterDocument) => [chapter.id, ...flattenStoredNodes(chapter.nodes).map(node => node.id)]

    it('are made of what they name, so that a line inserted moves no other chapter’s, nor the lines around it', async () => {
        const before = await made(story(''))
        const after = await made(story('A new line, inserted.\n'))

        expect(before.chapters.map(chapter => chapter.title)).toEqual(['First', 'Second', 'Third'])
        expect(before.manifest.chapters.map(chapter => chapter.id)).toEqual(after.manifest.chapters.map(chapter => chapter.id))
        expect(before.manifest.project.id).toBe('sample-tiny')

        expect(idsOf(required(after.chapters[1]))).toEqual(idsOf(required(before.chapters[1])))
        expect(idsOf(required(after.chapters[2]))).toEqual(idsOf(required(before.chapters[2])))
        // In the chapter edited, every page there was is still there under its own identifier, and one is new.
        const first = idsOf(required(before.chapters[0]))
        const edited = idsOf(required(after.chapters[0]))

        expect(first.every(id => edited.includes(id))).toBe(true)
        expect(edited.length).toBe(first.length + 1)
        // Identical pages of one chapter get an identifier each.
        const second = idsOf(required(before.chapters[1]))

        expect(new Set(second).size).toBe(second.length)
    })

    it('are plain, and none is left of the counter the importer counts with', async () => {
        const archive = await made(story(''))
        const text = JSON.stringify([archive.manifest, archive.chapters])

        expect(text).not.toMatch(/"sample-tiny-\d+"/)

        for (const id of [...archive.manifest.project.decisions.map(decision => decision.id), ...archive.chapters.flatMap(idsOf)]) {
            expect(id).toMatch(/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/)
        }
    })

    it('in a translation laid over the story are the first language\'s where it lines up, made of what they name in it elsewhere', async () => {
        const empty = await writeZip([], new Date('2026-01-01T00:00:00Z'))
        const built = await buildSampleFrom(
            { id: 'tiny', folder: '', name: 'Tiny', description: 'A tiny story.' },
            story(''),
            empty,
            new Date('2026-11-17T10:00:00Z'),
            ['[import: story fr]\n# Premier\nUne ligne.\n[set: Which = Left]\n# Deuxième\nMême ligne.\n# Troisième\nRien ne change.\n'],
        )
        const archive = await readGameArchive(built.archive)
        const french = archive.chapters.map(chapter => required(chapter.translations?.fr))
        const [firstEnglish] = flattenStoredNodes(required(archive.chapters[0]).nodes).map(node => node.id)

        expect(french.map(translation => translation.title)).toEqual(['Premier', 'Deuxième', 'Troisième'])
        // English keeps its own stable identifiers, which saves made in English name.
        expect(firstEnglish).toMatch(/^chapter-first-[0-9a-f]{8}$/u)
        // The page lines up with the English chapter’s first; the value set after it, which English does not set, is French alone.
        expect(flattenStoredNodes(required(french[0]).nodes).map(node => node.id))
            .toEqual([firstEnglish, expect.stringMatching(/^chapter-first-fr-[0-9a-f]{8}$/u)])
    })

    it('stay those of their previous names when the sample says so, so that older saves still find them', async () => {
        const empty = await writeZip([], new Date('2026-01-01T00:00:00Z'))
        const text =
            '[import: story en]\n[counter: To hit = 3]\n[counter: Luck = 0]\n[decision: Mood = Calm | Angry]\n\n# First\n[add: To hit 1]\nA line.\n'
        const source = { id: 'tiny', folder: '', name: 'Tiny', description: 'A tiny story.' }
        const plain = await readGameArchive((await buildSampleFrom(source, text, empty, new Date('2026-11-17T10:00:00Z'))).archive)
        const renamedSource = { ...source, previousNames: { counters: { 'To hit': 'ToHit' } } }
        const kept = await readGameArchive((await buildSampleFrom(renamedSource, text, empty, new Date('2026-11-17T10:00:00Z'))).archive)

        expect(plain.manifest.project.counters.map(counter => counter.id)).toEqual(['counters-to-hit', 'counters-luck'])
        expect(kept.manifest.project.counters.map(counter => [counter.id, counter.name])).toEqual([
            ['counters-tohit', 'To hit'],
            ['counters-luck', 'Luck'],
        ])
        expect(JSON.stringify(kept.chapters)).toContain('"counters-tohit"')
        // The earlier name stays in the game, where a save made under it finds the counter.
        expect(kept.manifest.project.counters.map(counter => counter.formerNames)).toEqual([['ToHit'], undefined])
        expect(plain.manifest.project.counters.map(counter => counter.formerNames)).toEqual([undefined, undefined])
        expect(kept.manifest.project.decisions.map(decision => decision.id)).toEqual(
            plain.manifest.project.decisions.map(decision => decision.id),
        )
    })

    it('of a value stay those of its previous name in its own decision only, when listed under that decision', async () => {
        const empty = await writeZip([], new Date('2026-01-01T00:00:00Z'))
        const text = '[import: story en]\n[decision: Bag = Cat portrait | Kazoo]\n[decision: Bargain = Cat portrait | Kazoo]\n\n# First\nA line.\n'
        const source = {
            id: 'tiny',
            folder: '',
            name: 'Tiny',
            description: 'A tiny story.',
            previousNames: { 'decisions-bargain': { 'Cat portrait': 'Portrait' } },
        }
        const kept = await readGameArchive((await buildSampleFrom(source, text, empty, new Date('2026-11-17T10:00:00Z'))).archive)

        expect(kept.manifest.project.decisions.map(decision => decision.values.map(value => value.id))).toEqual([
            ['decisions-bag-cat-portrait', 'decisions-bag-kazoo'],
            ['decisions-bargain-portrait', 'decisions-bargain-kazoo'],
        ])
        expect(kept.manifest.project.decisions.map(decision => decision.values.map(value => value.formerNames))).toEqual([
            [undefined, undefined],
            [['Portrait'], undefined],
        ])
    })

    it('of Knee-Deep stay those its older saves point at, whatever was renamed since', async () => {
        const built = await buildSample(
            required(SAMPLES.find(sample => sample.id === 'knee-deep')),
            samplesFolder,
            new Date('2026-11-17T10:00:00Z'),
        )
        const { counters, decisions } = (await readGameArchive(built.archive)).manifest.project
        const counterId = (name: string) => counters.find(counter => counter.name === name)?.id
        const decision = (name: string) => decisions.find(candidate => candidate.name === name)
        const valueId = (decisionName: string, valueName: string) => decision(decisionName)?.values.find(value => value.name === valueName)?.id

        expect(counterId('To hit')).toBe('counters-tohit')
        expect(counterId('Armour class')).toBe('counters-ac')
        expect(counterId('Max HP')).toBe('counters-maxhp')
        expect(counterId('Foe HP')).toBe('counters-foehp')
        expect(counterId('Lid')).toBe('counters-i')
        expect(counterId('Chest')).toBe('counters-pick')
        expect(decision('Foe name')?.id).toBe('decisions-foename')
        expect(decision('Left hint')?.id).toBe('decisions-lefthint')
        expect(valueId('Bargain', 'Cat portrait')).toBe('decisions-bargain-portrait')
        expect(valueId('Offered', 'Cat portrait')).toBe('decisions-offered-portrait')
        expect(valueId('Bag', 'Cat portrait')).toBe('decisions-bag-cat-portrait')
        expect(counters.find(counter => counter.name === 'Max HP')?.formerNames).toEqual(['MaxHP'])
        expect(decision('Next weapon')?.formerNames).toEqual(['NextWeapon'])
        expect(decision('Bargain')?.values.find(value => value.name === 'Cat portrait')?.formerNames).toEqual(['Portrait'])
        expect(counters.find(counter => counter.name === 'HP')?.formerNames).toBeUndefined()
    }, 60_000)

    it('give the same hash for the same content, whatever the date of export, and another for other content', async () => {
        const empty = await writeZip([], new Date('2026-01-01T00:00:00Z'))
        const source = { id: 'tiny', folder: '', name: 'Tiny', description: 'A tiny story.' }
        const first = await buildSampleFrom(source, story(''), empty, new Date('2026-11-17T10:00:00Z'))
        const later = await buildSampleFrom(source, story(''), empty, new Date('2026-12-01T10:00:00Z'))
        const edited = await buildSampleFrom(source, story('A new line.\n'), empty, new Date('2026-11-17T10:00:00Z'))
        const renamed = await buildSampleFrom(
            { ...source, description: 'Another description.' },
            story(''),
            empty,
            new Date('2026-11-17T10:00:00Z'),
        )

        expect(later.hash).toBe(first.hash)
        expect(edited.hash).not.toBe(first.hash)
        expect(renamed.hash).not.toBe(first.hash)
    })
})

describe('the identifiers of a sample\'s fight', () => {
    it('follow the cards of a fight they are made of: each foe\'s counters, the card picked, the cards added', async () => {
        const text = [
            '[import: story en]',
            '[stats: Rat has HP 5]',
            '[decision: Kind = Rat]',
            '[decision: Marked = nobody]',
            '',
            '# Fight',
            '[foes: Rat]',
            '[set: Kind = Rat]',
            '[foes: add {Kind}]',
            '[loop]',
            '[choice: Aim on foes]',
            '> Run = Run [cancel]',
            '[if: Aim is Run]',
            '[break]',
            '[end]',
            '[set: Marked = {Aim}]',
            '[add: HP of {Marked} -3]',
            'Hit {Aim}: {HP of Rat A} and {HP of Rat B} left.',
            '[if: HP of {Aim} <= 0]',
            '[foes: remove {Aim}]',
            '[end]',
            '[if: no foes are left]',
            '[break]',
            '[end]',
            '[end]',
            'Over.',
        ].join('\n')
        const empty = await writeZip([], new Date('2026-01-01T00:00:00Z'))
        const source = { id: 'tiny', folder: '', name: 'Tiny', description: 'A tiny story.' }
        const archive = await readGameArchive((await buildSampleFrom(source, text, empty, new Date('2026-11-17T10:00:00Z'))).archive)
        const runtime = new StoryRuntime({ project: archive.manifest.project, chapters: archive.chapters, assetUrls: new Map() })
        const pages: string[] = []

        runtime.start(0)

        for (let step = runtime.snapshot.step; step.type !== 'end' && pages.length < 20; step = runtime.snapshot.step) {
            if (step.type === 'choice') {
                runtime.choose(required(step.choice.options[0]).id)
            } else if (step.type === 'page') {
                pages.push(runtime.withValues(step.page.text))
                runtime.next()
            }
        }
        expect(pages).toEqual(['Hit Rat A: 2 and 5 left.', 'Hit Rat A: -1 and 5 left.', 'Hit Rat B: -1 and 2 left.', 'Hit Rat B: -1 and -1 left.', 'Over.'])
    })
})
