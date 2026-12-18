// Datajack's settings open from the library, before any game: on a screen of their own, drawn as in a
// game and kept for the profile, filling the window, its scrolling area out to the right edge;
// Escape goes back to the library, drawn at the interface size chosen, its least height still one window.
import { createProfile, pause } from './harness.mjs'

export default async function check(page, { serve }) {
    await createProfile(page, await serve('datajack'), 'Pascal')
    await page.clickButton('Settings', '.header-tools .button')
    await page.waitFor('.settings-screen .overlay')
    page.check(
        'the settings open from the library',
        await page.evaluate(`document.querySelector('.settings-screen h2')?.textContent`),
        'Settings',
    )
    page.check('the language is among them, within reach', await page.evaluate(`(() => {
    const category = document.querySelector('.settings-screen .category')
    category.scrollTop = category.scrollHeight
    return category.lastElementChild.getBoundingClientRect().bottom <= category.getBoundingClientRect().bottom + 1
      && category.lastElementChild.querySelector('select') !== null
  })()`), true)
    await page.evaluate(`[...document.querySelectorAll('.settings-screen .category-button')]
    .find(button => button.textContent.trim() === 'Accessibility')
    .click()`)
    await pause(100)
    await page.evaluate(
        `[...document.querySelectorAll('.settings-screen .choice-button')].find(button => button.textContent.trim() === 'Jumps to the speaker').click()`,
    )
    await pause(100)
    await page.screenshot('settings')
    await page.setViewport(844, 390, 2)
    await pause(300)
    page.check('on a phone held sideways, they fill the window and scroll out to its right edge', await page.evaluate(`(() => {
    const stage = document.querySelector('.settings-screen .stage').getBoundingClientRect()
    const category = document.querySelector('.settings-screen .category').getBoundingClientRect()
    return [Math.round(stage.left), Math.round(stage.right), category.right >= window.innerWidth - 2]
  })()`), [0, 844, true])
    await page.screenshot('settings-phone')
    await page.resetViewport()
    await pause(300)
    await page.evaluate(`[...document.querySelectorAll('.settings-screen [aria-label="Interface size"] .choice-button')]
    .find(button => button.textContent.trim() === '150%')
    .click()`)
    await pause(100)
    await page.press('Escape')
    await pause(300)
    page.check(
        'Escape goes back to the library',
        await page.evaluate(`!!document.querySelector('.library') && !document.querySelector('.settings-screen')`),
        true,
    )
    page.check('the library is drawn at 150 %, its least height one window', await page.evaluate(`(() => {
    const library = document.querySelector('.library')
    return [getComputedStyle(library).zoom, Math.round(parseFloat(getComputedStyle(library).minHeight) * 1.5) === window.innerHeight]
  })()`), ['1.5', true])
    await page.screenshot('library-150')
    page.check(
        'what was chosen is kept for the profile',
        await page.evaluate(
            `Object.entries(localStorage).find(([key]) => key.startsWith('datajack:settings:'))?.[1].includes('"namePlateMotion":"jump"')`,
        ),
        true,
    )
}
