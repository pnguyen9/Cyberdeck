// Several overlays on one character, with the Candlewick Undercroft's pictures, in the preview: `[overlay: add …]` lays
// one more over those there, on a foe's card as on a member's of the party, in the order they were added, one `behind`
// under the character; `[overlay: remove …]` takes that one away, the others staying; `[overlay: …]` alone takes the
// place of them all, and `none` clears them.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createProjectWithStory, pause, shownStep } from './harness.mjs'

const PICTURES = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'sample', 'candlewick', 'candlewick-assets.zip')

const STORY = `[party: Wren, Bryn]
[foes: Beetle, Beetle]
[overlay: shell on Beetle A]
[overlay: add flames on Beetle A]
[overlay: add dazzle on Beetle A]
[overlay: haze behind Wren]
[overlay: add silk on Wren]
[overlay: add flames on Wren]
All at once.
[overlay: remove flames on Beetle A]
[overlay: remove silk on Wren]
The fire is out.
[overlay: flames on Beetle A]
[overlay: none on Wren]
One left.`

/** Each card with overlays: its name, how many lie behind its picture and how many over it, each picture loaded. */
const overlaysByCard = page => page.evaluate(`[...document.querySelectorAll('.viewport .party .card')].flatMap(card => {
    const overlays = [...card.querySelectorAll('.overlay')]
    const behind = overlays.filter(overlay => overlay.classList.contains('behind'))
    return overlays.length === 0 ? [] : [[card.querySelector('.plate').textContent.trim(), behind.length, overlays.length - behind.length]]
})`)

/** The pictures of a card's overlays, by their addresses, in the order drawn. */
const picturesOn = (page, name) => page.evaluate(`[...[...document.querySelectorAll('.viewport .party .card')]
    .find(card => card.querySelector('.plate').textContent.trim() === ${JSON.stringify(name)}).querySelectorAll('.overlay')]
    .map(overlay => (overlay.matches('img') ? overlay : overlay.querySelector('img'))?.src ?? null)`)

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Overlays', STORY)
    page.check('the import accepts every tag', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', [PICTURES])
    await page.waitFor('.message[role=status]', 30000)
    await pause(800)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(900)

    page.check('every overlay shows at once', [await shownStep(page), await overlaysByCard(page)], ['All at once.', [['Wren', 1, 2], ['Beetle A', 0, 3]]])
    const [shell, , dazzle] = await picturesOn(page, 'Beetle A')

    await page.screenshot('all-at-once')
    await page.press(' ')
    await pause(500)
    page.check('one taken away leaves the others', [await shownStep(page), await overlaysByCard(page)], [
        'The fire is out.',
        [['Wren', 1, 1], ['Beetle A', 0, 2]],
    ])
    page.check('those left are the ones laid before and after it, in their order', await picturesOn(page, 'Beetle A'), [shell, dazzle])
    await page.screenshot('fire-out')
    await page.press(' ')
    await pause(500)
    page.check('an overlay alone takes the place of all, none clears them', [await shownStep(page), await overlaysByCard(page)], [
        'One left.',
        [['Beetle A', 0, 1]],
    ])
}
