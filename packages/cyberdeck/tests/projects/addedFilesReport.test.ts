import { countingEnvironment, previewImport } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { castMessages } from '../../src/i18n/castMessages'
import { addedFilesReport } from '../../src/projects/addedFilesReport'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { memoryProjectStore } from './memoryProjectStore'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const file = (name: string, mediaType: string) => ({ name, mediaType, bytes: new Uint8Array([1]) })

/** A project of the text given, held in memory, with the files given added to it. */
async function filesAddedTo(text: string, files: readonly ReturnType<typeof file>[]) {
    const memory = memoryProjectStore()
    const environment = countingEnvironment({ date: '2026-12-11T12:00:00.000Z' })
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport(text, open.project, layout), { type: 'newChapters' }, null)
    const matches = await open.addFiles(files, () => Promise.resolve(1))

    return { matches, project: open.project }
}

describe('added files report', () => {
    it('names the entry each file went to, in the language of the messages', async () => {
        const { matches, project } = await filesAddedTo(
            '# One\n[bg: street]\n[music: calm]\n[sound: door]\n[illustration: Sunrise]\n[video: Opening]\n[enter: marie]\nHello.',
            [
                file('street.png', 'image/png'),
                file('calm.ogg', 'audio/ogg'),
                file('door.wav', 'audio/wav'),
                file('sunrise.png', 'image/png'),
                file('Opening.webm', 'video/webm'),
                file('Opening.vtt', 'text/vtt'),
                file('marie.png', 'image/png'),
                file('text-box.png', 'image/png'),
                file('cover.png', 'image/png'),
                file('Quill.woff2', 'font/woff2'),
            ],
        )

        expect(addedFilesReport(matches, project, castMessages.en)).toBe(
            '10 files added: street.png → Background street, calm.ogg → Music calm, door.wav → Sound door, '
            + 'sunrise.png → Illustration Sunrise, Opening.webm → Video Opening, Opening.vtt → Captions of Opening, '
            + 'marie.png → marie, normal, text-box.png → Frame of the text box, cover.png → Cover of the game and '
            + 'Quill.woff2 → Font Quill.',
        )
        expect(addedFilesReport(matches.slice(0, 1), project, castMessages.fr)).toBe(castMessages.fr.filesAdded([
            { fileName: 'street.png', entry: 'Décor street' },
        ]))
    })

    it('says which files went nowhere, and why', async () => {
        const { matches, project } = await filesAddedTo('# One\nHello.', [file('notes.png', 'image/png'), file('script.js', 'text/javascript')])

        expect(addedFilesReport(matches, project, castMessages.en)).toBe(
            'Not used, no entry of that name: notes.png. Not used, not a kind of file Datajack plays: script.js.',
        )
    })
})
