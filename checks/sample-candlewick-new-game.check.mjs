// The Candlewick Undercroft sample started again in Datajack: the quest given in the first game stays so in the next, which
// opens on its own words, the candles counted at once and the undercroft door open.
import { addSample, createProfile } from './harness.mjs'
import { withPinnedRandom } from './walking.mjs'
import { CANDLEWICK, enterUndercroft, placeName, startAtStreet, topLeftGauges } from './candlewickGame.mjs'

export const app = 'datajack'

/** Asks for a new game from the library, then says yes to leaving the autosave behind. */
async function startOver(page) {
    await page.evaluate(`document.querySelector('.game .button.primary + .button').click()`)
    await page.waitFor('.game .button.primary')
    await withPinnedRandom(page, () => page.clickButton('Start over', '.game .button.primary'))
}

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    await enterUndercroft(page, await startAtStreet(page))

    await page.navigate(url)
    await page.waitFor('.shelf')
    const again = await startAtStreet(page, startOver)

    page.check('a new game tells that the cellars are as they were left', again.pages[0]?.startsWith('Another evening falls on Candlewick Lane'), true)
    page.check('its candles are counted from the start', (await topLeftGauges(page)).map(([name]) => name), ['Candle', 'Spares'])
    await enterUndercroft(page, again, { isCandleNeeded: false })
    page.check('the undercroft door is open without going to the chandlery again', await placeName(page), 'The undercroft')
}
