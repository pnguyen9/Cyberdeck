// A candle with a fraction left, `seeing {Candle} squares` at 2.80 then 2.30: the two squares in sight are lit, and
// the square after them is drawn dimmed by the fraction, brighter at 0.8 than at 0.3, so the view fades step by step.
import { createProjectWithStory, pause } from './harness.mjs'
import { untilWalking } from './walking.mjs'

const STORY = `[counter: Candle = 2.80]
[dungeon: Cellar, seeing {Candle} squares]
# # # # # # # # # #
# S . . . . . . E #
# # . # # . # # # #
# # # # # # # # # #
[end]
[at E: way out = Out]
[every step: add Candle -0.5]
The candle burns down.
[walk: Cellar from S facing east]`

/** The light on each dimmed layer of the view, as its style gives it. */
const fadingLights = page => page.evaluate(`[...document.querySelectorAll('.viewport .walk-scene:last-child .fading')]
  .map(layer => layer.style.getPropertyValue('--light'))`)

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Fading walk', STORY)
    page.check('the import accepts the candlelit cellar', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)
    await untilWalking(page)
    await pause(900)
    const bright = await fadingLights(page)

    page.check('at 2.80, the square past sight is drawn at 0.8 of its light', bright.length > 0 && bright.every(light => light === '0.8'), true)
    page.check('the dark of a sight of 0 stays away', await page.evaluate(`!!document.querySelector('.viewport .walk-dark')`), false)
    await page.screenshot('walk-fading-0.8')

    await page.evaluate(`document.querySelector('.viewport .walk-button.forward').click()`)
    await pause(1200)
    const dim = await fadingLights(page)

    page.check('a step later, at 2.30, the same square on is drawn at 0.3', dim.length > 0 && dim.every(light => light === '0.3'), true)
    await page.screenshot('walk-fading-0.3')
}
