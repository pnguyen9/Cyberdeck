// The time away counts from when the player last decided something or left the game, in Datajack:
// continuing days later, rereading the last page to the end screen is no play, so a new game started
// from there still counts the days away.
import { createProfile, createProjectWithStory, exportGame, installGame, isEnded, openGame, playUntilStop, shownStep } from './harness.mjs'

const STORY = `# One
[if: time away > 1440]
Back after days away.
[else]
Back at once.
[end]
[ending: Home]`

const DAYS_LATER_MILLISECONDS = 3 * 24 * 60 * 60 * 1000

export default async function check(page, { url, serve }) {
    await createProjectWithStory(page, url, 'Away', STORY)
    const archive = await exportGame(page, 'away.zip')

    await createProfile(page, await serve('datajack'), 'Pascal')
    await installGame(page, archive)
    await openGame(page)

    await page.clickButton('Play', '.button')
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent.startsWith('Back') === true`)
    page.check('the first visit counts no time away', await shownStep(page), 'Back at once.')
    await playUntilStop(page)
    page.check('the game ends', await isEnded(page), true)
    await page.evaluate(`document.querySelector('.leave-button').click()`)
    // Back in the library, the game's panel still open, offering to continue from its autosave.
    await page.waitUntil(`[...document.querySelectorAll('.games .button')].some(button => button.textContent.trim() === 'Continue')`)

    // Three days pass on the player's clock.
    await page.evaluate(`(() => {
    const RealDate = Date
    window.Date = class extends RealDate {
      constructor(...given) { given.length === 0 ? super(RealDate.now() + ${DAYS_LATER_MILLISECONDS}) : super(...given) }
      static now() { return RealDate.now() + ${DAYS_LATER_MILLISECONDS} }
    }
  })()`)
    await openGame(page)
    await page.clickButton('Continue', '.button')
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent.startsWith('Back') === true`)
    await playUntilStop(page)
    page.check('continuing rereads the last page to the end', await isEnded(page), true)
    await page.clickButton('New game', '.end-button')
    await page.waitFor('.viewport .end-confirm', 2000)
    await page.clickButton('New game', '.end-button')
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent.startsWith('Back') === true`, 4000)
    page.check('a new game started from the end screen counts the days away', await shownStep(page), 'Back after days away.')
}
