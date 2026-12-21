// A walk too dark to see, `seeing {Candle} squares` with the counter at 0: the view sinks into the dark, the walls
// close around the party still dimly made out, so that a narrow corridor never reads as open floor into a void.
import { createProjectWithStory, pause } from './harness.mjs'
import { untilWalking } from './walking.mjs'

const STORY = `[counter: Candle = 0]
[dungeon: Cellar, seeing {Candle} squares]
# # # # # # #
# S . . . E #
# # # . # # #
# # # # # # #
[end]
[at E: way out = Out]
The candle gutters out.
[walk: Cellar from S facing east]`

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Dark walk', STORY)
    page.check('the import accepts the dark cellar', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)
    await untilWalking(page)
    await pause(900)
    page.check(
        'in the dark, the view sinks into the dark, the corridor\'s walls on either side dimly drawn',
        await page.evaluate(`[
          !!document.querySelector('.viewport .walk-dark'),
          document.querySelectorAll('.viewport .walk-sketch.walk-piece polygon.side').length > 0,
        ]`),
        [true, true],
    )
    await page.screenshot('walk-dark')
}
