// The player's settings, in Cyberdeck's preview, a category at a time: pages shown at once, a key given to another action,
// the music volume, the text hidden with the right button, and all of it kept for the next preview;
// the menu's buttons showing their keys, and the keys of Save, Load and the routes, Ctrl left to the browser.
import { createProjectWithSample, pause, shownStep, visibleText } from './harness.mjs'

/** Whether N is among the keys of the Next action, in the Controls settings. */
const NEXT_KEYS_HOLD_N = `[...document.querySelectorAll('.overlay .key-row')]
  .find(row => row.textContent.includes('Next'))
  .querySelector('.inputs')
  .textContent.includes('N')`

export default async function check(page, { url }) {
    await createProjectWithSample(page, url, 'Settings')
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(500)

    await page.press('o')
    page.check('O opens the settings', await page.evaluate(`document.querySelector('.overlay h2')?.textContent`), 'Settings')
    page.check('the preview offers no choice of whose settings', await page.evaluate(`document.querySelector('.overlay .scope') === null`), true)
    await page.evaluate(`[...document.querySelectorAll('.overlay .check input')][0].click()`)
    await pause(100)
    page.check('pages can be shown at once', await page.evaluate(`document.querySelector('.overlay .setting-value').textContent`), 'instant')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Controls').click()`,
    )
    await pause(100)

    await page.evaluate(
        `[...document.querySelectorAll('.overlay .key-row')].find(row => row.textContent.includes('Next')).querySelector('.add').click()`,
    )
    await pause(100)
    await page.press('n')
    page.check('a key pressed is given to the action', await page.evaluate(NEXT_KEYS_HOLD_N), true)
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .key-row')].find(row => row.textContent.includes('Log')).querySelector('.add').click()`,
    )
    await pause(100)
    await page.press('n')
    page.check(
        'taking a key from another action says so',
        await page.evaluate(`document.querySelector('.overlay .notice').textContent`),
        'N now does “Log”, no longer “Next”.',
    )
    await page.evaluate(`[...document.querySelectorAll('.overlay .key-row')]
    .find(row => row.textContent.includes('Log'))
    .querySelector('.remove:last-of-type, .input:last-child .remove')
    .click()`)
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .key-row')].find(row => row.textContent.includes('Next')).querySelector('.add').click()`,
    )
    await pause(100)
    await page.press('n')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'General').click()`,
    )
    await pause(100)
    await page.setValue('.overlay input[aria-label="Music and videos volume"]', '20')
    await pause(100)
    page.check('the music volume follows the slider', await page.evaluate(`document.querySelector('.viewport audio').volume`), 0.2)
    await page.press('Escape')
    await pause(200)
    page.check('Escape closes the settings', await page.evaluate(`document.querySelector('.overlay') === null`), true)

    // The first page began typing before the change: the first press completes it, the next one moves on.
    await page.press('n')
    const before = await shownStep(page)

    await page.press('n')
    await pause(300)
    const after = await shownStep(page)

    page.check('the new key moves on', after !== before, true)
    page.check('the page is shown at once', await visibleText(page), after)

    await page.evaluate(`document.querySelector('.viewport .screen')
    .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }))`)
    await pause(200)
    page.check(
        'the right button hides the text',
        await page.evaluate(
            `document.querySelector('.viewport .textbox') === null && document.querySelector('.viewport .quick-menu') === null`,
        ),
        true,
    )
    await page.evaluate(`document.querySelector('.viewport .screen').click()`)
    await pause(200)
    page.check(
        'a click shows it again, without moving on',
        [await page.evaluate(`document.querySelector('.viewport .textbox') !== null`), await shownStep(page)],
        [true, after],
    )
    await page.screenshot('playing')

    await page.press('Escape')
    await pause(300)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(500)
    await page.press('o')
    const instant = await page.evaluate(`document.querySelector('.overlay .setting-value').textContent`)

    await page.screenshot('settings')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Controls').click()`,
    )
    await pause(100)
    page.check('the settings are kept for the next preview', [instant, await page.evaluate(NEXT_KEYS_HOLD_N)], ['instant', true])
    await page.screenshot('settings-controls')

    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    await page.evaluate(`[...document.querySelectorAll('.overlay .check')]
    .find(label => label.textContent.includes('Show the keys'))
    .querySelector('input')
    .click()`)
    await page.press('Escape')
    await pause(200)
    // Log lost its keys above; State, Cyberdeck's own, has none.
    page.check(
        'each button of the menu shows its first key',
        await page.evaluate(
            `[...document.querySelectorAll('.viewport .quick-button')].map(button => button.querySelector('kbd')?.dataset.key ?? '')`,
        ),
        ['←', '', 'K', 'D', '', 'A', 'S', 'R', 'O', 'B'],
    )
    page.check('the menu stays within the stage', await page.evaluate(`(() => {
    const stage = document.querySelector('.viewport .screen').getBoundingClientRect()
    const menu = document.querySelector('.viewport .quick-menu').getBoundingClientRect()
    return menu.left >= stage.left && menu.right <= stage.right
  })()`), true)
    await page.screenshot('menu-keys')
    await page.press('k', { ctrl: true })
    await pause(200)
    page.check('Ctrl+K stays the browser\'s', await page.evaluate(`document.querySelector('.overlay') === null`), true)
    await page.press('k')
    await pause(200)
    page.check('K opens the save panel', await page.evaluate(`document.querySelector('.overlay')?.getAttribute('aria-label')`), 'Save')
    await page.press('k')
    await pause(200)
    page.check('and K closes it', await page.evaluate(`document.querySelector('.overlay') === null`), true)
    await page.press('d')
    await pause(200)
    page.check('D opens the load panel', await page.evaluate(`document.querySelector('.overlay')?.getAttribute('aria-label')`), 'Load')
    await page.press('Escape')
    await pause(200)
    await page.press('r')
    await pause(800)
    page.check('R opens the routes', await page.evaluate(`document.querySelector('.map-screen') !== null`), true)
    await page.press('r')
    await pause(400)
    page.check('R closes the routes', await page.evaluate(`document.querySelector('.map-screen') === null`), true)
}
