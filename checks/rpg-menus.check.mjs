// The RPG menus in Cyberdeck's preview. `[foes: Rat, Rat, Bat]` draws the foes' cards, the rats lettered A and B, along
// the top of the stage, then along the top of a walk's framed view, clear of its message box and buttons, screen readers
// hearing the foes present. `[choice: Target on foes]` is picked on the cards: the arrows move a red rectangle from card
// to card, around the foe's picture on the stage too, and the right button backs out (`[cancel]`). In the Cellar
// sample, Enter during the walk makes camp (`, menu Camp`), whose Party shows the party full screen (`[check party]`)
// until Escape; Escape closes the camp's menu, back to the walk where it stood; Look around (`[observe]`) has the walk
// say the wax hoard's line marked `when observed`, or the otherwise line elsewhere; the rats' fight picks Attack, then
// a rat on its card: Escape backs out to the actions, Attack selected again, and Enter or a click on a card picks the
// rat, which leaves the row.
import { advanceUntil, createProjectWithStory, pause, pickOption, shownStep } from './harness.mjs'

const STORY = `[dungeon: Hall]
# # # # # #
# S . . . #
# # # # # #
[end]
[party: Bryn, Ash]
[foes: Rat, Rat, Bat]
[enter: Bat center]
A bat hangs from the beam, two rats below it.
[choice: Target on foes]
> Rat A = Rat A
> Bat = Bat
> Back = Back [cancel]
[exit: Bat]
Picked: {Target}.
[walk: Hall from S facing east]`

/** The cards of the foes' row: each name, and whether the red rectangle surrounds it. */
const foeCards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party.foes .card')]
  .map(card => card.querySelector('.plate').textContent.trim() + (card.classList.contains('targeted') ? ' ◻' : ''))`)
/** Whether the walk waits for a move: its buttons show, which a scene played from the walk puts away. */
const isWalking = page => page.evaluate(`!!document.querySelector('.viewport .walk .walk-pad')`)
const announced = page => page.evaluate(`document.querySelector('.viewport .announcement')?.textContent ?? ''`)
const focusedOption = page => page.evaluate(`document.activeElement?.classList.contains('option') ? document.activeElement.textContent.trim() : null`)

/** Presses Space through the pages until the walk shows. */
async function untilWalking(page) {
    for (let press = 0; press < 10 && !await isWalking(page); press++) {
        await page.press(' ')
        await pause(400)
    }
}

/** A story of its own: the foes' row on the stage, the target picked on it and on the picture, then over the walk's view. */
async function foesInAWalk(page, url) {
    await createProjectWithStory(page, url, 'Foes', STORY)
    page.check('the import accepts every piece', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)
    page.check('the foes show as cards, the rats lettered, along the top of the stage', [
        await foeCards(page),
        await page.evaluate(`document.querySelector('.viewport .party.foes').classList.contains('top')`),
        await page.evaluate(`document.querySelector('.viewport .party.foes .announcement').textContent.trim()`),
    ], [['Rat A', 'Rat B', 'Bat'], true, 'Foes: Rat A, Rat B and Bat.'])
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    page.check('a choice on foes offers the cards named by its options, the first highlighted, a Back button apart', [
        await foeCards(page),
        await page.evaluate(`[...document.querySelectorAll('.viewport .option')].map(option => option.textContent.trim() + ' ' + option.className)`),
    ], [['Rat A ◻', 'Rat B', 'Bat'], ['Back option cancel']])
    await page.press('ArrowRight')
    page.check('the arrows move the red rectangle to the bat, around its picture on the stage too', [
        await foeCards(page),
        await page.evaluate(`document.querySelector('.viewport .character .layered').classList.contains('targeted')`),
    ], [['Rat A', 'Rat B', 'Bat ◻'], true])
    await page.screenshot('rpg-target')
    await page.evaluate(`document.querySelector('.viewport .screen')
  .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }))`)
    await pause(600)
    page.check('the right button backs out', await shownStep(page), 'Picked: Back.')
    await untilWalking(page)
    await pause(900)
    page.check('in a walk, the foes stand along the top of the framed view, clear of its message box and buttons', await page.evaluate(`(() => {
    const box = selector => document.querySelector('.viewport ' + selector).getBoundingClientRect()
    const row = box('.party.foes')
    const frame = box('.walk-frame')
    const apart = (one, other) => one.right <= other.left || other.right <= one.left || one.bottom <= other.top || other.bottom <= one.top
    return [row.top >= frame.top, row.bottom <= frame.bottom, apart(row, box('.walk-message')), apart(row, box('.walk-pad'))]
  })()`), [true, true, true, true])
    await page.screenshot('rpg-foes-walk')
    await page.press('Enter')
    await pause(400)
    page.check('without a menu, Enter does nothing in a walk', [await isWalking(page), await page.evaluate(`!!document.querySelector('.walk-button.menu')`)], [
        true,
        false,
    ])
}

/** Moves the party from the preview's State panel to a square, facing a way, and closes the panel. */
async function placeParty(page, square, facing) {
    await page.evaluate(`[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim().startsWith('State')).click()`)
    await page.waitFor('.state-panel .party-square')
    await page.evaluate(`(() => {
  const square = document.querySelector('.state-panel .party-square')
  square.value = ${JSON.stringify(square)}
  square.dispatchEvent(new Event('change'))
  const facing = document.querySelector('.state-panel .party-facing')
  facing.value = ${JSON.stringify(facing)}
  facing.dispatchEvent(new Event('change'))
})()`)
    await pause(400)
    await page.evaluate(`document.querySelector('.state-panel .close').click()`)
    await pause(300)
}

/** Makes camp, looks around, and gives the line the walk says once it resumes. */
async function lookAround(page) {
    await page.press('Enter')
    await pause(600)
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await pickOption(page, 'Look around')
    await pause(900)

    return page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim() ?? ''`)
}

/** The Cellar sample: camp from the walk, then the rats' fight on their cards. */
async function cellarCampAndRats(page, url) {
    await page.navigate(url)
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
    await pause(600)
    const where = await announced(page)

    await page.press('Enter')
    await pause(600)
    page.check('Enter makes camp', await shownStep(page), 'You set the candle down on a flagstone and rest a moment.')
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    page.check('the camp’s menu: Party, Items and Look around, Close apart', await page.evaluate(`[...document.querySelectorAll('.viewport .option')]
  .map(option => option.textContent.trim())`), ['Party', 'Items', 'Look around', 'Close'])
    await page.screenshot('rpg-camp')
    await pickOption(page, 'Party')
    await pause(600)
    page.check('Party checks the party, its cards full screen with their gauges (`[check party]`)', await page.evaluate(`[
  ...document.querySelectorAll('.viewport [role=dialog][aria-label="Party"] .card'),
].map(card => [card.querySelector('.plate').textContent.trim(), card.querySelectorAll('.card-gauge').length])`), [['Wren', 1]])
    await page.screenshot('rpg-party-check')
    await page.press('Escape')
    await pause(600)
    page.check('Escape closes it, back to the camp’s menu', await page.evaluate(`[...document.querySelectorAll('.viewport .option')]
  .map(option => option.textContent.trim())`), ['Party', 'Items', 'Look around', 'Close'])
    await page.press('Escape')
    await pause(900)
    page.check('Escape closes the camp, back to the walk where it stood', [await isWalking(page), await announced(page)], [true, where])

    page.check('nothing to observe at the stairs', await lookAround(page), 'Nothing here but dust and old wax drips.')
    await placeParty(page, '3,8', 'south')
    page.check('the wax hoard observed', await lookAround(page), 'Someone has scratched a tally into the wall: forty marks, and a candle drawn beside them.')

    await placeParty(page, '2,3', 'south')
    await page.press('ArrowUp')
    await pause(900)
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await pickOption(page, 'Attack')
    await pause(900)
    page.check('Attack, then a rat to pick on its card', await foeCards(page), ['Rat A ◻', 'Rat B', 'Rat C'])
    await page.press('Escape')
    await pause(900)
    page.check('Escape backs out to the actions, Attack selected again', await focusedOption(page), 'Attack')
    await page.press('Enter', { text: '\r' })
    await pause(900)
    await page.press('ArrowLeft')
    page.check('the arrows go around the row', await foeCards(page), ['Rat A', 'Rat B', 'Rat C ◻'])
    await page.press('Enter')
    await pause(600)
    page.check('Enter picks the rat, which leaves the row', [await shownStep(page), await foeCards(page)], [
        'Your boot catches Rat C. It squeals and flees.',
        ['Rat A', 'Rat B'],
    ])
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await pickOption(page, 'Attack')
    await pause(900)
    await page.evaluate(`document.querySelector('.viewport .party.foes .target[aria-label="Rat B"]').click()`)
    await pause(600)
    page.check('a click on a card picks it', [await shownStep(page), await foeCards(page)], ['Your boot catches Rat B. It squeals and flees.', ['Rat A']])
}

export default async function check(page, { url }) {
    await foesInAWalk(page, url)
    await cellarCampAndRats(page, url)
}
