// The Cellar sample's street, in Datajack: a choice shown one building at a time in the walk's frame, its sign under
// it, the author's picture or the engine's own drawing with the value written on it, the building said in words.
// Left and right turn past the buildings with the walk's turn, round from the last to the first; up goes in, which
// picks its option, and Enter does too. Played as a game: no going back. With "Remember the option I picked", the
// street opens on the building picked last. The cellar door leads down to the walk.
import { addSample, createProfile, openGame, pause, shownStep } from './harness.mjs'

export const app = 'datajack'

const isOnStreet = page => page.evaluate(`!!document.querySelector('.viewport .street')`)
/** Whether the walk waits for a move: its buttons show, which a scene played from the walk puts away. */
const isWalking = page => page.evaluate(`!!document.querySelector('.viewport .walk .walk-pad')`)
const announced = page => page.evaluate(`document.querySelector('.viewport .announcement')?.textContent ?? ''`)
const building = page => page.evaluate(`(() => {
  const scene = document.querySelector('.viewport .street .walk-scene:first-child')
  return scene === null ? null : {
    sign: scene.querySelector('.street-sign')?.textContent.trim() ?? null,
    picture: scene.querySelector('.street-picture') !== null,
    drawnName: scene.querySelector('.fascia-name')?.textContent.trim() ?? null,
  }
})()`)
const backButton = page => page.evaluate(`[...document.querySelectorAll('.viewport .quick-button')]
  .find(candidate => candidate.textContent.trim().startsWith('◀ Back'))?.disabled ?? null`)

/** Presses Space through the pages until the street shows, then waits for it to take a going in. */
async function untilStreet(page) {
    for (let press = 0; press < 10 && !await isOnStreet(page); press++) {
        await page.press(' ')
        await pause(400)
    }
    await pause(500)
}

/** Presses keys one after another, each turn over before the next. */
async function keys(page, ...pressed) {
    for (const key of pressed) {
        await page.press(key)
        await pause(300)
    }
}

/** Turns on "Remember the option I picked" in Settings, Accessibility. */
async function rememberOption(page) {
    await page.press('o')
    await pause(200)
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    await page.evaluate(`[...document.querySelectorAll('.overlay .check')]
    .find(label => label.textContent.includes('Remember the option'))
    .querySelector('input')
    .click()`)
    await pause(100)
    await page.press('Escape')
    await pause(300)
    await page.evaluate(`document.activeElement?.blur()`)
}

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, 'Cellar')
    await openGame(page, 'Cellar')
    await page.clickButton('Play', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
    await untilStreet(page)
    page.check(
        'the street opens on its first building, drawn by the engine with its value, its sign under it, said in words',
        [await building(page), await announced(page), await backButton(page)],
        [{ sign: 'The cellar door', picture: false, drawnName: 'Cellar' }, 'The cellar door: building 1 of 3.', true],
    )
    await keys(page, 'ArrowRight')
    page.check('right turns to the next building, the author’s picture', [await building(page), await announced(page)], [
        { sign: 'The chandler\'s', picture: true, drawnName: null },
        'The chandler\'s: building 2 of 3.',
    ])
    await page.screenshot('street-chandler')
    await keys(page, 'ArrowUp')
    page.check('up goes in, which picks the building', [await isOnStreet(page), await shownStep(page)], [
        false,
        'The chandler looks up from her moulds. "Something down there eats my wax. Take a candle, and mind the rats."',
    ])
    await untilStreet(page)
    page.check('the street comes back on its first building', (await building(page))?.sign, 'The cellar door')

    await rememberOption(page)
    await keys(page, 'ArrowLeft')
    page.check('left from the first building turns round to the last', (await building(page))?.sign, 'The old well')
    await page.press('Enter', { text: '\r' })
    await pause(300)
    page.check('Enter goes in too', await shownStep(page), 'You lean over the old well. Far below, the water gives your candle back to you.')
    await untilStreet(page)
    page.check('with the option remembered, the street opens on the building picked last', (await building(page))?.sign, 'The old well')

    await keys(page, 'ArrowRight')
    await page.evaluate(`document.querySelector('.viewport .street .walk-button.forward').click()`)
    await pause(300)

    for (let press = 0; press < 6 && !await isWalking(page); press++) {
        await page.press(' ')
        await pause(400)
    }
    page.check('the cellar door leads down to the walk', [await isOnStreet(page), await isWalking(page)], [false, true])
}
