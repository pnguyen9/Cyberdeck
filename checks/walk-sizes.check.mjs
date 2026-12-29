// A walk through the Candlewick Undercroft at every interface and text size, in a window and on a phone held sideways, a
// wall just bumped into: the message box holds its words under the place's name, nothing stands over anything else, and
// the view keeps its size once a move says a line, at the largest interface, or two, at the usual size.
import { addSample, createProfile, pause } from './harness.mjs'
import { CANDLEWICK, enterUndercroft, startAtStreet } from './candlewickGame.mjs'
import { chooseSizes, emulatePhone, troublesAtEverySize } from './phone.mjs'

export const app = 'datajack'

const caption = page => page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim() ?? null`)
const TWO_LINES = 'Something has been gnawing the apple crates here. Two steps from the stairs, and no light.'
const captionLines = page => page.evaluate(`(() => {
  const words = document.querySelector('.viewport .walk-caption')
  return Math.round(words.offsetHeight / parseFloat(getComputedStyle(words).lineHeight))
})()`)
const viewHeight = page => page.evaluate(`Math.round(document.querySelector('.viewport .walk-frame').getBoundingClientRect().height)`)

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    const seen = await startAtStreet(page)

    await enterUndercroft(page, seen)
    const usualHeight = await viewHeight(page)

    await page.evaluate(`document.querySelector('.viewport .walk-caption').textContent = ${JSON.stringify(TWO_LINES)}`)
    await pause(300)
    page.check('two lines fit the message box at the usual size, the view as large', [await captionLines(page), await viewHeight(page)], [2, usualHeight])
    await page.evaluate(`document.querySelector('.viewport .walk-caption').textContent = ''`)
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
