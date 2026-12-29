// A walk through the Candlewick Undercroft at every interface and text size, in a window and on a phone held sideways, a
// wall just bumped into: the message box holds its words under the place's name, nothing stands over anything else, and
// at the largest size the view keeps its size once a move says something.
import { addSample, createProfile, pause } from './harness.mjs'
import { CANDLEWICK, enterUndercroft, startAtStreet } from './candlewickGame.mjs'
import { chooseSizes, emulatePhone, troublesAtEverySize } from './phone.mjs'

export const app = 'datajack'

const caption = page => page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim() ?? null`)
const viewHeight = page => page.evaluate(`Math.round(document.querySelector('.viewport .walk-frame').getBoundingClientRect().height)`)

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    const seen = await startAtStreet(page)

    await enterUndercroft(page, seen)
    await chooseSizes(page, '150%', '100%')
    page.check('nothing is said on the way in', await caption(page), '')
    const silentHeight = await viewHeight(page)

    for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowUp']) {
        await page.press(key)
        await pause(700)
    }
    page.check('the bump into the wall is told', await caption(page), 'You bump into the wall.')
    page.check('the view keeps its size as the words come', await viewHeight(page), silentHeight)
    page.check('while walking, everything holds its words and stands clear, at any size', await troublesAtEverySize(page, 'walk'), {})
    await emulatePhone(page, 'landscape')
    page.check('on a phone too', await troublesAtEverySize(page, 'phone'), {})
}
