// Auto mode holds while the player answers a choice, then goes on by itself; going back from the choice
// stops it, as it answers nothing; the end stops it.
import { createProjectWithStory, isEnded, pause, pickOption, shownStep } from './harness.mjs'

const STORY = `A free day.
[choice: Day]
> Rest at home = Rest
> Go for a walk = Walk
The sun sets.
Night falls.`

const isAutoPressed = page => page.evaluate(`document.querySelector('.viewport .auto-button').getAttribute('aria-pressed')`)

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Free day', STORY)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)

    await page.press('a')
    await pause(3000)
    page.check(
        'auto mode waits at the choice, still on',
        [await page.evaluate(`document.querySelectorAll('.viewport .option').length`), await isAutoPressed(page)],
        [2, 'true'],
    )
    // Arrows move between options: they answer the question, they do not take over from auto mode.
    await page.press('ArrowDown')
    await pause(300)
    page.check('moving between options keeps it on', await isAutoPressed(page), 'true')

    await page.evaluate(
        `[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.includes('Back')).click()`,
    )
    await pause(3000)
    page.check(
        'Back at the choice stops it, the page before staying',
        [await isAutoPressed(page), await shownStep(page)],
        ['false', 'A free day.'],
    )
    await page.press('a')
    await pause(3000)
    page.check(
        'turned on again, it waits at the choice',
        [await page.evaluate(`document.querySelectorAll('.viewport .option').length`), await isAutoPressed(page)],
        [2, 'true'],
    )

    await pickOption(page, 'Go for a walk')
    await pause(300)
    page.check('the option chosen, the next page shows', await shownStep(page), 'The sun sets.')
    await pause(3000)
    page.check('and auto mode goes on from it', await shownStep(page), 'Night falls.')

    await pause(3000)
    page.check(
        'it reaches the end, which stops it',
        [await isEnded(page), await page.evaluate(`!!document.querySelector('.auto-button[aria-pressed="true"]')`)],
        [true, false],
    )
}
