import type { Locale } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useNameAndFolder } from '../../src/profiles/nameAndFolder'

afterEach(stopScopes)

/** An answer settled from outside, as the store finds a folder or the player picks one later. */
function pending<Value>() {
    let settle: (value: Value) => void = () => {}
    const promise = new Promise<Value>(resolve => {
        settle = resolve
    })

    return { promise, settle }
}

/** Lets every promise already settled reach the code awaiting it. */
const everyAnswer = () => new Promise(resolve => setTimeout(resolve))

/** A store whose default folders and picked folders are answered by the test, in any order. */
function storeAnsweredByTest() {
    const folderLookups = new Map<string, ReturnType<typeof pending<string | null>>>()
    const picks: { locale: Locale; answer: ReturnType<typeof pending<string | null>> }[] = []

    const store = {
        defaultSaveFolder: (name: string) => {
            const lookup = pending<string | null>()

            folderLookups.set(name, lookup)
            return lookup.promise
        },
        chooseFolder: (locale: Locale) => {
            const answer = pending<string | null>()

            picks.push({ locale, answer })
            return answer.promise
        },
    }

    /** Settles the lookup for a name and lets the watcher read its answer. */
    async function answerDefault(name: string, folder: string | null) {
        folderLookups.get(name)?.settle(folder)
        await nextTick()
    }

    return { store, folderLookups, picks, answerDefault }
}

describe('a profile\'s name and folder', () => {
    it('shows the default folder for the name typed, starting with the empty name', async () => {
        const { store, folderLookups, answerDefault } = storeAnsweredByTest()
        const fields = inScope(() => useNameAndFolder({ store, locale: () => 'en', report: () => {} }))

        expect([...folderLookups.keys()]).toEqual([''])
        await answerDefault('', null)
        expect(fields.defaultFolder.value).toBeNull()
        fields.name.value = 'Sam'
        await nextTick()
        await answerDefault('Sam', '/saves/Sam')
        expect(fields.defaultFolder.value).toBe('/saves/Sam')
        expect(fields.folder.value).toBeNull()
    })

    it('drops a default folder answered after the name changed again', async () => {
        const { store, answerDefault } = storeAnsweredByTest()
        const fields = inScope(() => useNameAndFolder({ store, locale: () => 'en', report: () => {} }))

        fields.name.value = 'Sa'
        await nextTick()
        fields.name.value = 'Sam'
        await nextTick()
        await answerDefault('Sam', '/saves/Sam')
        await answerDefault('Sa', '/saves/Sa')
        expect(fields.defaultFolder.value).toBe('/saves/Sam')
    })

    it('asks for a folder in the player\'s language and keeps the one picked', async () => {
        const { store, picks } = storeAnsweredByTest()
        const fields = inScope(() => useNameAndFolder({ store, locale: () => 'fr', report: () => {} }))

        const picking = fields.pickFolder()

        expect(picks.map(pick => pick.locale)).toEqual(['fr'])
        picks[0]?.answer.settle('/elsewhere')
        await picking
        expect(fields.folder.value).toBe('/elsewhere')
    })

    it('keeps the folder when the pick is cancelled', async () => {
        const { store, picks } = storeAnsweredByTest()
        const fields = inScope(() => useNameAndFolder({ store, locale: () => 'en', report: () => {} }))

        fields.folder.value = '/chosen'
        const picking = fields.pickFolder()

        picks[0]?.answer.settle(null)
        await picking
        expect(fields.folder.value).toBe('/chosen')
    })
    it('says why the default folder could not be found, and shows none', async () => {
        const reported: unknown[] = []
        const failure = new Error('no home folder')
        const store = {
            defaultSaveFolder: (name: string) => name === 'Sam' ? Promise.reject(failure) : Promise.resolve(`/saves/${name}`),
            chooseFolder: () => Promise.resolve(null),
        }
        const fields = inScope(() => useNameAndFolder({ store, locale: () => 'en', report: error => reported.push(error) }))

        await everyAnswer()
        expect(fields.defaultFolder.value).toBe('/saves/')
        fields.name.value = 'Sam'
        await everyAnswer()
        expect(fields.defaultFolder.value).toBeNull()
        expect(reported).toEqual([failure])
    })

    it('says why a folder could not be picked, and keeps the folder', async () => {
        const reported: unknown[] = []
        const failure = new Error('no dialog')
        const store = {
            defaultSaveFolder: () => Promise.resolve(null),
            chooseFolder: () => Promise.reject(failure),
        }
        const fields = inScope(() => useNameAndFolder({ store, locale: () => 'en', report: error => reported.push(error) }))

        fields.folder.value = '/chosen'
        await fields.pickFolder()
        expect(fields.folder.value).toBe('/chosen')
        expect(reported).toEqual([failure])
    })
})
