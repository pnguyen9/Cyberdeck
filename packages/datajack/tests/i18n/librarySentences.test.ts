import { describe, expect, it } from 'vitest'
import type { InstallOutcome } from '../../src/model/gameLibrary'
import { describeInstall, describeLibraryProblem, describeLibraryStatus, describeSampleReport, progressFileName } from '../../src/i18n/librarySentences'
import { messagesIn } from '../../src/i18n/messages'
import { SAVE_FILE_EXTENSION } from '../../shared/saveFiles'

const english = { text: messagesIn('en').library, pin: messagesIn('en').pin, locale: 'en' } as const
const french = { text: messagesIn('fr').library, pin: messagesIn('fr').pin, locale: 'fr' } as const

const OUTCOME: InstallOutcome = {
    gameId: 'the-letter',
    game: { name: 'The Letter' },
    release: '1.1',
    isNewGame: false,
    addedChapters: [],
    updatedChapters: [],
    wasOlder: false,
}

describe('install reports', () => {
    it('name a new game', () => {
        expect(describeInstall({ ...OUTCOME, isNewGame: true }, english)).toBe('The Letter 1.1 installed.')
        expect(describeInstall({ ...OUTCOME, isNewGame: true }, french)).toBe('Le jeu The Letter 1.1 est installé.')
    })

    it('name the game in Datajack\'s language, where its author gave the name there', () => {
        const game = { name: 'The Candlewick Undercroft', inLanguages: { fr: { name: 'Les Caves de la ruelle des Mèches' } } }
        const outcome = { ...OUTCOME, game, isNewGame: true }

        expect(describeInstall(outcome, english)).toBe('The Candlewick Undercroft 1.1 installed.')
        expect(describeInstall(outcome, french)).toBe('Le jeu Les Caves de la ruelle des Mèches 1.1 est installé.')
        expect(describeInstall({ ...outcome, game: { name: game.name, inLanguages: { 'fr-CA': { name: 'Les Caves' } } } }, french))
            .toBe('Le jeu Les Caves 1.1 est installé.')
    })

    it('list the chapters added and updated', () => {
        const outcome = { ...OUTCOME, addedChapters: ['Three', 'Four'], updatedChapters: ['One'] }

        expect(describeInstall(outcome, english)).toBe('The Letter 1.1: added Three and Four; updated One.')
        expect(describeInstall(outcome, french)).toBe('The Letter 1.1 : ajout des chapitres Three et Four ; mise à jour du chapitre One.')
    })

    it('count the untitled chapters after those named by their titles', () => {
        expect(describeInstall({ ...OUTCOME, addedChapters: [null, 'Three'] }, english)).toBe(
            'The Letter 1.1: added Three and an untitled chapter.',
        )
        expect(describeInstall({ ...OUTCOME, addedChapters: [null, 'Three', null], updatedChapters: [null] }, english)).toBe(
            'The Letter 1.1: added Three and 2 untitled chapters; updated an untitled chapter.',
        )
        expect(describeInstall({ ...OUTCOME, addedChapters: [null, 'Three'] }, french)).toBe(
            'The Letter 1.1\u00a0: ajout du chapitre Three et d’un chapitre sans titre.',
        )
        expect(describeInstall({ ...OUTCOME, addedChapters: [null, 'Three', null], updatedChapters: [null] }, french)).toBe(
            'The Letter 1.1\u00a0: ajout du chapitre Three et de 2 chapitres sans titre\u00a0; mise à jour d’un chapitre sans titre.',
        )
    })

    it('name the chapter before its title in French, so that no title is elided against', () => {
        expect(describeInstall({ ...OUTCOME, addedChapters: ['Aube'] }, french)).toBe('The Letter 1.1\u00a0: ajout du chapitre Aube.')
        expect(describeInstall({ ...OUTCOME, updatedChapters: ['Un rêve'] }, french)).toBe('The Letter 1.1\u00a0: mise à jour du chapitre Un rêve.')
        expect(describeInstall({ ...OUTCOME, addedChapters: ['Aube', 'Le Port'] }, french)).toBe(
            'The Letter 1.1\u00a0: ajout des chapitres Aube et Le Port.',
        )
        expect(describeInstall({ ...OUTCOME, addedChapters: [null] }, french)).toBe('The Letter 1.1\u00a0: ajout d’un chapitre sans titre.')
        expect(describeInstall({ ...OUTCOME, addedChapters: [null, null] }, french)).toBe('The Letter 1.1\u00a0: ajout de 2 chapitres sans titre.')
    })

    it('say when nothing is new, or the archive is older than the game installed', () => {
        expect(describeInstall(OUTCOME, english)).toBe('The Letter 1.1: nothing new.')
        expect(describeInstall({ ...OUTCOME, wasOlder: true }, english)).toBe(
            'This archive of The Letter is older than 1.1, which you already have: nothing to add.',
        )
        expect(describeInstall({ ...OUTCOME, wasOlder: true, addedChapters: ['Two'] }, english)).toBe(
            'This archive of The Letter is older than 1.1, which you already have: added Two.',
        )
        expect(describeInstall({ ...OUTCOME, wasOlder: true }, french)).toBe(
            'Cette archive du jeu The Letter est plus ancienne que la version 1.1 déjà installée : rien à ajouter.',
        )
    })

    it('name the progress file after the game, without the characters a file name refuses', () => {
        expect(progressFileName('The Letter', english.text)).toBe(`The Letter progress${SAVE_FILE_EXTENSION}`)
        expect(progressFileName('Aube: le retour?', french.text)).toBe(`Progression du jeu Aube le retour${SAVE_FILE_EXTENSION}`)
    })

    it('count chapters as French does, one or none in the singular', () => {
        expect([1, 0, 2].map(count => french.text.chapterCount({ count }))).toEqual(['1 chapitre', '0 chapitre', '2 chapitres'])
        expect(english.text.someChaptersMissing({ installed: 1, total: 2, missing: 'Chapter 1 — The Letter', missingCount: 1 })).toBe(
            '1 of 2 chapters · not installed: Chapter 1 — The Letter',
        )
        expect(french.text.someChaptersMissing({ installed: 1, total: 2, missing: 'Chapitre 1', missingCount: 1 }))
            .toBe('1 chapitre sur 2 · non installé\u00a0: Chapitre 1')
    })
})

describe('library notices', () => {
    const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)
    const { text } = english

    it('word what went wrong, a profile file named as one', () => {
        const fileFailed = { kind: 'fileFailed', fileName: 'sam.zip', error: new Error('broken') } as const

        expect(describeLibraryProblem({ ...fileFailed, isProfileFile: true }, english, errorText))
            .toBe(text.fileError({ fileName: 'sam.zip', error: text.profileNotGame }))
        expect(describeLibraryProblem({ ...fileFailed, isProfileFile: false }, english, errorText)).toBe('sam.zip: broken')
        expect(describeLibraryProblem({ kind: 'failed', error: new Error('disk full') }, english, errorText)).toBe('disk full')
        expect(describeLibraryProblem({ kind: 'progressNotWritten', game: { name: 'The Letter' } }, english, errorText))
            .toBe(text.progressNotWritten({ gameName: 'The Letter' }))
    })

    it('name the game in Datajack\'s language in every notice', () => {
        const game = { name: 'The Letter', inLanguages: { fr: { name: 'La Lettre' } } }
        const named = { gameName: 'La Lettre' }

        expect(describeLibraryStatus({ kind: 'removed', game }, french)).toBe(french.text.removed(named))
        expect(describeLibraryStatus({ kind: 'progressLoaded', game }, french)).toBe(french.text.progressLoaded(named))
        expect(describeLibraryStatus({ kind: 'erasedGameData', game, erased: { saves: true, progress: false } }, french))
            .toBe(french.text.erasedSaves(named))
        expect(describeLibraryProblem({ kind: 'progressNotRead', game }, french, errorText)).toBe(french.text.progressNotRead(named))
        expect(describeLibraryProblem({ kind: 'progressNotMerged', fileName: 'progress.json', game }, french, errorText))
            .toBe(french.text.progressNotMerged({ fileName: 'progress.json', ...named }))
        expect(describeLibraryProblem({ kind: 'cannotOpen', game, error: new Error('broken') }, french, errorText))
            .toBe(french.text.cannotOpen({ error: 'broken', ...named }))
        expect(describeLibraryStatus({ kind: 'removed', game }, english)).toBe(text.removed({ gameName: 'The Letter' }))
    })

    it('word what went well, what the PIN dialog did in the language shown', () => {
        const pinSet = { kind: 'pin', outcome: { kind: 'pinSet', profileName: 'Sam' } } as const

        expect(describeLibraryStatus({ kind: 'removed', game: { name: 'The Letter' } }, english)).toBe(text.removed({ gameName: 'The Letter' }))
        expect(describeLibraryStatus(pinSet, english)).toBe(english.pin.isSet({ profileName: 'Sam' }))
        expect(describeLibraryStatus(pinSet, french)).toBe(french.pin.isSet({ profileName: 'Sam' }))
        const outcomes = [OUTCOME, { ...OUTCOME, isNewGame: true }]

        expect(describeLibraryStatus({ kind: 'installed', outcomes }, french))
            .toBe(`${describeInstall(OUTCOME, french)} ${describeInstall({ ...OUTCOME, isNewGame: true }, french)}`)
    })

    it('word a sample not loaded as a matter of getting its files', () => {
        const sample = { name: 'Knee Deep', inLanguages: { fr: { name: 'Jusqu’aux genoux' } } }
        const report = { kind: 'notLoaded', sampleId: 'knee-deep', sample, isOnHost: true } as const

        expect(describeSampleReport(report, english, errorText)).toBe(text.sampleNotLoadedOnline({ name: 'Knee Deep' }))
        expect(describeSampleReport({ ...report, isOnHost: false }, french, errorText)).toBe(french.text.sampleNotLoaded({ name: 'Jusqu’aux genoux' }))
    })

    it('say a sample is up to date by its name in Datajack\'s language', () => {
        const game = { name: 'The Candlewick Undercroft', inLanguages: { fr: { name: 'Les Caves de la ruelle des Mèches' } } }
        const report = { kind: 'installed', sampleId: 'candlewick', outcome: { ...OUTCOME, game } } as const

        expect(describeSampleReport(report, french, errorText)).toBe(french.text.sampleUpToDate({ name: 'Les Caves de la ruelle des Mèches' }))
    })
})
