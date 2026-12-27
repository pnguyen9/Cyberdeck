// A game's own settings, from its card in the library: at first the profile's, for every game; given
// its own, it starts from them, and what changes there changes for that game alone, in the game too;
// back to the profile's, its own are set aside and come back when chosen again. Its map, opened from
// the library after a reload, follows its own settings, one window tall.
import { createProfile, createProjectWithStory, exportGame, installGame, openGame, pause, pickOption, playProfile } from './harness.mjs'

export const app = 'datajack'

const STORY = `— Marie: Hello.
— Marie: Goodbye.
[choice: Farewell]
> Wave = Wave
> Walk away = Walk
The end.`

const motion = page => page.evaluate(`[...document.querySelectorAll('.choice-button')]
  .find(button => button.getAttribute('aria-checked') === 'true'
    && ['Slides to the speaker', 'Jumps to the speaker', 'Stays put'].includes(button.textContent.trim()))
  ?.textContent.trim() ?? null`)
const scope = page => page.evaluate(`(() => {
  const group = document.querySelector('.scope')
  return group === null ? null : [
    group.querySelector('span').textContent,
    [...group.querySelectorAll('label')].find(label => label.querySelector('input').checked)?.textContent.trim()
  ]
})()`)
const accessibility = page =>
    page.evaluate(`[...document.querySelectorAll('.category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`)
const pick = (page, text) =>
    page.evaluate(
        `[...document.querySelectorAll('.choice-button')].find(button => button.textContent.trim() === ${JSON.stringify(text)}).click()`,
    )

export default async function check(page, { url, serve }) {
    await createProjectWithStory(page, await serve('cyberdeck'), 'Own settings', STORY)
    const archive = await exportGame(page, 'own-settings.zip')

    await createProfile(page, url, 'Pascal')
    await installGame(page, archive)
    await openGame(page)

    await page.clickButton('Settings', '.game .link-button')
    await page.waitFor('.settings-screen .overlay')
    page.check('a game uses the profile settings at first', await scope(page), [
        'Settings for Own settings:',
        'the profile’s, for every game',
    ])
    await page.evaluate(
        `[...document.querySelectorAll('.scope label')].find(label => label.textContent.trim() === 'its own').querySelector('input').click()`,
    )
    await pause(200)
    await accessibility(page)
    await pause(100)
    await pick(page, 'Slides to the speaker')
    await pause(200)
    page.check(
        'given its own, it changes for that game',
        [await scope(page), await motion(page)],
        [['Settings for Own settings:', 'its own'], 'Slides to the speaker'],
    )
    await page.press('Escape')
    await pause(300)

    await page.clickButton('Settings', '.header-tools .button')
    await page.waitFor('.settings-screen .overlay')
    await accessibility(page)
    await pause(100)
    page.check('the profile keeps its own, with no game named', [await scope(page), await motion(page)], [null, 'Stays put'])
    await page.press('Escape')
    await pause(300)

    await page.clickButton('Play', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
    await page.evaluate(
        `[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim() === 'Settings').click()`,
    )
    await pause(300)
    await accessibility(page)
    await pause(100)
    page.check(
        'in the game, its own settings',
        [await scope(page), await motion(page)],
        [['Settings for Own settings:', 'its own'], 'Slides to the speaker'],
    )
    await page.evaluate(`[...document.querySelectorAll('.scope label')]
    .find(label => label.textContent.trim() === 'the profile’s, for every game')
    .querySelector('input')
    .click()`)
    await pause(200)
    page.check(
        'back to the profile settings, its own set aside',
        [await scope(page), await motion(page)],
        [['Settings for Own settings:', 'the profile’s, for every game'], 'Stays put'],
    )
    await page.evaluate(
        `[...document.querySelectorAll('.scope label')].find(label => label.textContent.trim() === 'its own').querySelector('input').click()`,
    )
    await pause(200)
    page.check(
        'its own again, as they were',
        [await scope(page), await motion(page)],
        [['Settings for Own settings:', 'its own'], 'Slides to the speaker'],
    )

    await page.evaluate(`[...document.querySelectorAll('.overlay [aria-label="Interface size"] .choice-button')]
    .find(button => button.textContent.trim() === '150%')
    .click()`)
    await pause(200)
    await page.press('Escape')
    await pause(300)

    for (let press = 0; press < 4 && !(await page.evaluate(`!!document.querySelector('.viewport .option')`)); press++) {
        await page.press(' ')
        await pause(500)
    }
    await pickOption(page, 'Wave')
    await pause(500)

    // Reloaded, no game has been played: the map opened from the library reads the game's own settings.
    await page.reload()
    await page.waitFor('.play-profile, .library')

    if (await page.evaluate(`!!document.querySelector('.play-profile')`)) {
        await playProfile(page, 'Pascal')
    }
    await openGame(page)
    await page.clickButton('Routes', '.button')
    await page.waitFor('.map-screen')
    await pause(300)
    page.check('its map, from the library, at its own interface size and one window tall', await page.evaluate(`(() => {
    const map = document.querySelector('.map-screen')
    return [
      getComputedStyle(map).zoom,
      map.getBoundingClientRect().bottom <= window.innerHeight + 1,
      document.documentElement.scrollHeight <= window.innerHeight
    ]
  })()`), ['1.5', true, true])
    await page.screenshot('map-150')
}
