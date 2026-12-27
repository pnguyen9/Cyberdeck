import { previewImport, required } from '@cyberdeck/core'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { useCastTab } from '../../src/projects/useCastTab'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** A file as the page hands it over, holding one byte. */
const picked = (name: string, type: string) => ({ name, type, arrayBuffer: () => Promise.resolve(new Uint8Array([1]).buffer) })

/** The cast tab over a project of the text given, held in memory, every picture given measuring `pictureSize`. */
async function castTabOver(text: string, pictureSize = { width: 1920, height: 1080 }) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport(text, open.project, layout), { type: 'newChapters' }, null)
    const model = createProjectModel(open, error => String(error))
    const castTab = inScope(() => useCastTab({
        ...model,
        measureFontWidth: () => Promise.resolve(1.25),
        measurePicture: () => Promise.resolve(pictureSize),
        locale: () => 'en',
        messages: () => messagesIn('en').cast,
    }))

    return { castTab, model, memory }
}

describe('cast tab', () => {
    it('lists the entries the story names, saying which have no file yet', async () => {
        const { castTab } = await castTabOver('# One\n[bg: street]\n[music: calm]\n[enter: marie]\nHello.')

        expect(castTab.hasNoEntries.value).toBe(false)
        expect(castTab.missingText.value).toBe('3 entries have no file yet: players will see a placeholder.')
        expect(castTab.backgrounds.value.map(entry => [entry.name, entry.fileText, entry.fileStatus])).toEqual([['street', 'no file', 'missing']])
        expect(castTab.sections.value.characters).toEqual({ count: 1, missingText: '1 without a file' })
        expect(castTab.kindsPresent.value).toEqual(['characters', 'backgrounds', 'music'])
        expect(castTab.filterKinds.value.map(kind => kind.label)).toEqual(['Characters', 'Backgrounds', 'Music'])
    })

    it('gives dropped files to the entries named like them, saying what became of each, with thumbnails', async () => {
        const { castTab, model } = await castTabOver('# One\n[bg: street]\nHello.')

        castTab.dragOver()
        expect(castTab.isDraggingOver.value).toBe(true)
        await castTab.drop([picked('street.png', 'image/png'), picked('notes.png', 'image/png'), picked('script.js', 'text/javascript')])
        expect(castTab.isDraggingOver.value).toBe(false)
        expect(model.message.value).toBe(
            '1 file added: street.png → Background street. Not used, no entry of that name: notes.png. '
            + 'Not used, not a kind of file Datajack plays: script.js.',
        )
        expect(castTab.missingText.value).toBeNull()
        await nextTick()
        await Promise.resolve()
        const [street] = castTab.backgrounds.value

        expect([street?.fileName, street?.fileText, street?.fileStatus, street?.imageUrl?.startsWith('memory:')])
            .toEqual(['street.png', 'street.png', 'present', true])
    })

    it('warns of a very large picture until files are given again, keeping it as it is', async () => {
        const { castTab, model } = await castTabOver('# One\n[bg: street]\nHello.', { width: 6000, height: 4000 })

        await castTab.addFiles([picked('street.png', 'image/png')])
        expect(model.message.value).toBe('1 file added: street.png → Background street.')
        expect(castTab.heavyWarning.value).toBe(
            'Very large picture: street.png (6000×4000). Games are shown at 1920×1080: '
            + 'with more pixels than 3840×2160, a picture can slow the game down, or be too much for a phone.',
        )
        expect(castTab.backgrounds.value.map(entry => entry.fileStatus)).toEqual(['present'])
        await castTab.addFiles([picked('notes.txt', 'text/plain')])
        expect(castTab.heavyWarning.value).toBeNull()
    })

    it('shows the thumbnails it can read when a picture cannot be', async () => {
        const { castTab, model, memory } = await castTabOver('# One\n[bg: street]\n[bg: alley]\nHello.')
        const fileNameOf = (assetId: string) => model.open.project.assets.find(asset => asset.id === assetId)?.fileName
        const readable = memory.store.assetUrl

        memory.store.assetUrl = (projectId, assetId) =>
            fileNameOf(assetId) === 'alley.png' ? Promise.reject(new Error('unreadable')) : readable(projectId, assetId)
        await castTab.drop([picked('street.png', 'image/png'), picked('alley.png', 'image/png')])
        await nextTick()
        await Promise.resolve()
        await Promise.resolve()
        const thumbnails = castTab.backgrounds.value.map(entry => [entry.name, entry.imageUrl?.startsWith('memory:') ?? null])

        expect(thumbnails).toEqual([['street', true], ['alley', null]])
    })

    it('measures a font given, saying how wide it draws', async () => {
        const { castTab } = await castTabOver('# One\nHello.')

        await castTab.addFiles([picked('Quill.woff2', 'font/woff2')])
        expect(castTab.fonts.value.map(font => [font.name, font.fileText, font.widthText])).toEqual([
            ['Quill', 'Quill.woff2', '125% as wide as the text box’s font'],
        ])
    })

    it('removes an entry the story names no longer only when asked, saying so', async () => {
        const { castTab, model } = await castTabOver('# One\nA.\n# Two\n[bg: street]\nB.')

        await castTab.addFiles([picked('street.png', 'image/png')])
        await model.act(() => model.open.removeChapter(required(model.chapters.value[1]).id))
        expect(castTab.unusedKept.value.map(unused => unused.description)).toEqual(['Background street'])
        expect(castTab.sections.value.unusedKept.count).toBe(1)

        await castTab.removeUnused(required(castTab.unusedKept.value[0]).name)
        expect(model.message.value).toBe('Background street is removed, with its file.')
        expect(castTab.unusedKept.value).toEqual([])
    })

    it('notes a character that only speaks, and one showing another’s pictures', async () => {
        const { castTab } = await castTabOver('# One\n[character: card1 = card]\n[enter: card1]\n— Marie: Hello.')

        expect(castTab.characters.value.map(character => [character.name, character.note])).toEqual([
            ['card', null],
            ['card1', 'Shows the pictures of card: the files go to the entries of card.'],
            ['Marie', 'Speaks only, never on stage'],
        ])
    })

    it('sets how characters are drawn, a choice it does not know drawing them as the project does', async () => {
        const { castTab } = await castTabOver('# One\n[enter: marie]\nHello.')
        const marieId = required(castTab.characters.value[0]).id

        expect(castTab.characters.value[0]?.note).toBeNull()
        await castTab.setFraming(null, 'upperBody')
        expect([castTab.projectFraming.value, castTab.asProjectText.value]).toEqual(['upperBody', 'as the project: upper body'])
        await castTab.setFraming(marieId, 'fullBody')
        await castTab.setDrawnFacing(marieId, 'left')
        await castTab.setNameColor(marieId, '#ff0000')
        expect(castTab.characters.value.map(character => [character.framing, character.drawnFacing, character.nameColor])).toEqual([
            ['fullBody', 'left', '#ff0000'],
        ])
        await castTab.setFraming(marieId, 'project')
        await castTab.setDrawnFacing(marieId, 'viewer')
        expect(castTab.characters.value.map(character => [character.framing, character.drawnFacing])).toEqual([['project', 'viewer']])
    })

    it('lists the views each dungeon is drawn with, where each is seen from, as backgrounds too', async () => {
        const { castTab } = await castTabOver([
            '[dungeon: Cellar]',
            '# # # #',
            '# S . #',
            '# # # #',
            '[end]',
            '[view: Cellar 2,2 facing east = cellar-corridor]',
            '[dungeon: Attic]',
            '# # #',
            '# S #',
            '# # #',
            '[end]',
            '# One',
            '[walk: Cellar from S facing east]',
        ].join('\n'))

        expect(castTab.dungeons.value.map(dungeon => [dungeon.name, dungeon.pictures.map(picture => [picture.name, picture.placeText, picture.fileStatus])]))
            .toEqual([['Cellar', [['cellar-corridor', 'View from 2,2, facing east', 'missing']]]])
        expect(castTab.sections.value.dungeons).toEqual({ count: 1, missingText: '1 without a file' })
        expect(castTab.backgrounds.value.map(entry => entry.name)).toEqual(['cellar-corridor'])
        expect(castTab.unusedKept.value).toEqual([])
    })

    it('lists the pieces of a dungeon’s wall set, a piece added by its file name, and what stands in its squares', async () => {
        const { castTab } = await castTabOver([
            '[dungeon: Cellar, walls of stone]',
            '# # # # #',
            '# S B . #',
            '# # # # #',
            '[end]',
            '[at B: show barrel]',
            '# One',
            '[walk: Cellar from S facing east]',
        ].join('\n'))

        await castTab.addFiles([picked('stone-front-left-1.png', 'image/png'), picked('barrel.png', 'image/png')])
        expect(castTab.dungeons.value.map(dungeon => [dungeon.name, dungeon.pictures.map(picture => [picture.name, picture.placeText, picture.fileStatus])]))
            .toEqual([['Cellar', [['front left 1', 'Piece of the wall set stone', 'present'], ['barrel', 'Standing on the squares B', 'present']]]])
        expect(castTab.unusedKept.value).toEqual([])
    })
})

