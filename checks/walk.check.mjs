// The Cellar sample walked in Datajack: the framed view above its message box, the author's drawn view where
// there is one and the engine's sketch elsewhere, steps and turns by the arrows and the buttons, a bump, a door
// opened, a mark's scene played and the walk back after it. The walk is played as a game: no going back,
// saving or loading there, with the usual reason; leaving and continuing finds the party where it stood, facing
// the same way, the door it opened still open and the key's mark played. Leaving by the way out ends the game.
// Cyberdeck's preview, which lets the author go back anyway, goes back to where the walk began.
import { addSample, createProfile, isEnded, openGame, pause, shownStep } from './harness.mjs'

export const app = 'datajack'

const LOCKED = 'This part is played as a game: no going back, saving or loading until it ends.'

const isWalking = page => page.evaluate(`!!document.querySelector('.viewport .walk')`)
const announced = page => page.evaluate(`document.querySelector('.viewport .announcement')?.textContent ?? ''`)
const caption = page => page.evaluate(`document.querySelector('.viewport .walk-message')?.textContent.trim() ?? ''`)
const drawnView = page => page.evaluate(`document.querySelector('.viewport .walk-scene:first-child .walk-picture') !== null`)
const quickButton = (page, label) => page.evaluate(`(() => {
  const button = [...document.querySelectorAll('.viewport .quick-button')]
    .find(candidate => candidate.textContent.trim().startsWith(${JSON.stringify(label)}))
  return button === undefined ? 'missing' : button.disabled ? 'off' : 'on'
})()`)

/** Presses the arrows one after another, each move's slide over before the next. */
async function walk(page, ...keys) {
    for (const key of keys) {
        await page.press(key)
        await pause(250)
    }
}

/** Presses Space through the pages until the walk shows. */
async function untilWalking(page) {
    for (let press = 0; press < 10 && !await isWalking(page); press++) {
        await page.press(' ')
        await pause(400)
    }
}

/** Datajack: the walk from the start, a door, the key's scene, a bump, and the locks of game mode. */
async function walkToTheKey(page) {
    await untilWalking(page)
    page.check(
        'the walk shows the author’s view of the first square, and says it in words',
        [await drawnView(page), await announced(page)],
        [true, 'Facing east. A door 3 squares ahead. A wall on the left, a way on the right.'],
    )
    page.check('the walk is played as a game: no going back, saving or loading', [
        await quickButton(page, '◀ Back'),
        await quickButton(page, 'Save'),
        await quickButton(page, 'Load'),
    ], ['off', 'off', 'off'])
    await page.press('Backspace')
    await pause(300)
    page.check(
        'the key going back says why it does nothing',
        await page.evaluate(`document.querySelector('.viewport .notice')?.textContent.trim() ?? null`),
        LOCKED,
    )
    await page.screenshot('walk-start')
    await walk(page, 'ArrowUp', 'ArrowUp')
    page.check('two steps forward: the engine’s sketch, the door just ahead', [await drawnView(page), await announced(page)], [
        false,
        'You step forward. Facing east. A door just ahead. A wall on the left, a wall on the right.',
    ])
    await walk(page, 'ArrowUp')
    page.check('a step into the closed door opens it', await caption(page), 'The door opens.')
    await page.screenshot('walk-door-opened')
    await walk(page, 'ArrowUp', 'ArrowUp', 'ArrowRight')
    await page.evaluate(`document.querySelector('.viewport .walk-button.forward').click()`)
    await pause(600)
    page.check('the key’s mark plays its scene, the walk out of view', [await isWalking(page), await shownStep(page)], [
        false,
        'An old iron key hangs on a nail, red with rust. You take it.',
    ])
    await untilWalking(page)
    page.check('then the walk comes back, on the key’s square', await isWalking(page), true)
    await walk(page, 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp')
    page.check('a step into the wall bumps', await caption(page), 'You bump into the wall.')
}

/** Datajack: leaving and continuing, the party where it stood, then out by the iron door. */
async function continueAndLeave(page) {
    await page.evaluate(`document.querySelector('.leave-button').click()`)
    await pause(800)
    await openGame(page, 'Cellar')
    await page.clickButton('Continue', '.button')
    await page.waitFor('.viewport .walk')
    await pause(600)
    page.check(
        'continuing finds the party on the same square, facing the same way',
        await announced(page),
        'Facing south. A wall just ahead. A wall on the left, a way on the right.',
    )
    await walk(page, 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp')
    page.check('the key’s mark, played once, plays no more', await isWalking(page), true)
    await walk(page, 'ArrowUp', 'ArrowLeft')
    page.check(
        'the door opened stays open',
        await announced(page),
        'You turn left. Facing west. The way goes on as far as you can see. A way on the left, a wall on the right.',
    )
    await walk(page, 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowRight')
    page.check('before the iron door, the author’s view of it', await drawnView(page), true)
    await page.screenshot('walk-iron-door')
    await walk(page, 'ArrowUp')
    page.check('the key opens the iron door', await caption(page), 'The door opens.')
    await walk(page, 'ArrowUp', 'ArrowUp')
    await pause(400)
    page.check(
        'the way out leaves the cellar, the story going on after the walk',
        await shownStep(page),
        'The iron door swings open on the stairs. You climb out into the garden, candle still burning.',
    )

    for (let press = 0; press < 4 && !await isEnded(page); press++) {
        await page.press(' ')
        await pause(600)
    }
    page.check('to its ending', await isEnded(page), true)
}

/** Cyberdeck's preview: going back from the walk returns the party to where the walk began. */
async function previewGoesBack(page, cyberdeck) {
    await page.navigate(cyberdeck)
    await page.waitFor('.samples .sample')
    await page.evaluate(`[...document.querySelectorAll('.samples .sample')]
  .find(card => card.querySelector('h3').textContent === 'Cellar')
  .querySelector('button')
  .click()`)
    await page.waitFor('.tab')
    await pause(800)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
    await untilWalking(page)
    await walk(page, 'ArrowUp', 'ArrowRight')
    await page.press('Backspace')
    await pause(600)
    page.check(
        'the preview goes back to where the walk began, facing as it began',
        [await isWalking(page), (await announced(page)).endsWith('Facing east. A door 3 squares ahead. A wall on the left, a way on the right.')],
        [true, true],
    )
}

export default async function check(page, { url, serve }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, 'Cellar')
    await openGame(page, 'Cellar')
    await page.clickButton('Play', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
    await walkToTheKey(page)
    await continueAndLeave(page)
    await previewGoesBack(page, await serve('cyberdeck'))
}
