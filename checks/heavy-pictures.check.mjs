// A picture of more pixels than a 4K screen is pointed out with its size as it is added,
// its file kept as given; one of the stage's size is not. The cover in Details says so too.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { createProjectWithStory, pause } from './harness.mjs'

const STORY = `[bg: street]
Rain.
[bg: alley]
More rain.`

/** A PNG of one grey, `width` by `height`. */
function greyPicture(width, height) {
    const chunk = (type, data) => {
        const typed = Buffer.concat([Buffer.from(type, 'latin1'), data])
        const length = Buffer.alloc(4)
        const checksum = Buffer.alloc(4)

        length.writeUInt32BE(data.length)
        checksum.writeUInt32BE(crc32(typed))
        return Buffer.concat([length, typed, checksum])
    }
    const header = Buffer.alloc(13)

    header.writeUInt32BE(width, 0)
    header.writeUInt32BE(height, 4)
    header[8] = 8
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header),
        chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height, 0))),
        chunk('IEND', Buffer.alloc(0)),
    ])
}

export default async function check(page, { url, output }) {
    const folder = join(output, 'pictures')
    const pathOf = (name) => join(folder, name)

    mkdirSync(folder, { recursive: true })
    writeFileSync(pathOf('street.png'), greyPicture(6000, 4000))
    writeFileSync(pathOf('alley.png'), greyPicture(1920, 1080))
    writeFileSync(pathOf('cover.png'), greyPicture(6400, 3600))

    await createProjectWithStory(page, url, 'Heavy pictures', STORY)
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', [pathOf('street.png'), pathOf('alley.png')])
    await page.waitFor('.message[role=status]', 30000)
    await pause(600)
    const report = await page.statusText()
    const warning = await page.evaluate(`document.querySelector('.cast > .warning')?.textContent ?? ''`)

    page.check(
        'the heavy picture is pointed out with its size, the other only said to be added',
        [report.includes('2 files added'), warning.includes('Very large picture: street.png (6000×4000).'), warning.includes('alley.png')],
        [true, true, false],
    )
    await page.screenshot('heavy-picture')
    const keptSize = await page.evaluate(`(async () => {
      const sizes = await Promise.all([...document.querySelectorAll('.cast .thumbnail')].map(async image => (await (await fetch(image.src)).blob()).size))
      return sizes
    })()`)

    page.check('both files are kept as given', keptSize, ['street.png', 'alley.png'].map((name) => readFileSync(pathOf(name)).length))

    await page.clickButton('Details', '.tab')
    await page.waitFor('.cover-actions input[type=file]')
    await page.setFiles('.cover-actions input[type=file]', [pathOf('cover.png')])
    await page.waitFor('.cover-actions .warning', 30000)
    page.check(
        'the cover is said to be very large',
        await page.evaluate(`[...document.querySelectorAll('.cover-actions .warning')].map(note => note.textContent.includes('6400×3600'))`),
        [true],
    )
    await page.evaluate(`document.querySelector('.cover-actions .warning').scrollIntoView({ block: 'center' })`)
    await page.screenshot('heavy-cover')
}
