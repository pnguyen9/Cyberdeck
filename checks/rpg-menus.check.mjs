// The RPG menus in Cyberdeck's preview. `[stats]`, `[foes: add {Kind}]` and a choice on foes with no card option aim
// counters and effects at the card picked, `HP of {Aim}`, until no foe is left.
// `[foes: Rat, Rat, Bat]` draws the foes' cards, the rats lettered A and B, along
// the top of the stage, then along the top of a walk's framed view, clear of its message box and buttons, screen readers
// hearing the foes present. `[choice: Target on foes]` is picked on the cards: the arrows move a red rectangle from card
// to card, around the foe's picture on the stage too, which a click picks as its card. The cards are one stop of the
// focus: Tab goes to the button backing out, which hides the red rectangles and which the arrows reach too, Shift+Tab back
// to the cards; with the keys shown, the
// button shows Escape, as the walk's Menu button shows E. The right button backs out (`[cancel]`). In the Cellar of
// cellarGame.mjs, E during the walk makes camp, Enter and Space only moving on, (`, menu Camp`), whose Party shows the party full screen (`[check party]`)
// until Escape; Escape closes the camp's menu, back to the walk where it stood; Look around (`[observe]`) says at once
// the apple store's line marked `when observed`, or the otherwise line elsewhere, then the camp's menu comes back; the rats' fight picks Attack, then
// a rat on its card: Escape backs out to the actions, Attack selected again, and Enter or a click on a card picks the
// rat, which leaves the row; the rat standing in the view takes the pointer and the click as its card does.
import { previewCellar } from './cellarGame.mjs'
import { advanceUntil, createProjectWithStory, pause, pickOption, shownStep } from './harness.mjs'
import { isWalking, placeParty, untilWalking } from './walking.mjs'

const STORY = `[dungeon: Hall]
# # # # # #
# S . . . #
# # # # # #
[end]
[party: Bryn, Ash]
[foes: Rat, Rat, Bat]
[enter: Bat left]
A bat hangs from the beam, two rats below it.
[choice: Target on foes]
> Rat A = Rat A
> Bat = Bat
> Back = Back [cancel]
Picked: {Target}.
[choice: Target on foes]
> Rat A = Rat A
> Bat = Bat
> Back = Back [cancel]
Picked again: {Target}.
[exit: Bat]
[walk: Hall from S facing east]`

/** The cards of the foes' row: each name, and whether the red rectangle surrounds it. */
const foeCards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party.foes .card')]
  .map(card => card.querySelector('.plate').textContent.trim() + (card.classList.contains('targeted') ? ' ◻' : ''))`)
const announced = page => page.evaluate(`document.querySelector('.viewport .announcement')?.textContent ?? ''`)
/** The name of the card holding the focus, null when none does. */
const focusedTarget = page => page.evaluate(`document.activeElement?.classList.contains('target') ? document.activeElement.getAttribute('aria-label') : null`)

/** Ticks or unticks Show the keys on the buttons in the player's settings, and closes them. */
async function toggleKeys(page) {
    await page.press('o')
    await pause(300)
    await page.evaluate(`[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`)
    await pause(100)
    await page.evaluate(`[...document.querySelectorAll('.overlay .check')]
    .find(label => label.textContent.includes('Show the keys'))
    .querySelector('input')
    .click()`)
    await page.press('Escape')
    await pause(300)
}
const focusedOption = page => page.evaluate(`document.activeElement?.classList.contains('option') ? document.activeElement.textContent.trim() : null`)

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
        await page.evaluate(`document.querySelector('.viewport .character .layered .target-mark') !== null`),
    ], [['Rat A', 'Rat B', 'Bat ◻'], true])
    await page.screenshot('rpg-target')
    page.check('the cards are one stop of the focus, the highlighted card holding it', [
        await focusedTarget(page),
        await page.evaluate(`[...document.querySelectorAll('.viewport .party.foes .target')].map(target => target.tabIndex)`),
    ], ['Bat', [-1, 0]])
    await page.press('Tab')
    page.check('Tab goes to the button backing out, the red rectangles gone', [
        await page.evaluate(`document.activeElement?.classList.contains('cancel') === true`),
        await foeCards(page),
        await page.evaluate(`document.querySelector('.viewport .target-mark') !== null`),
    ], [true, ['Rat A', 'Rat B', 'Bat'], false])
    await page.press('ArrowUp')
    await pause(300)
    const reachedFromBackOut = await focusedTarget(page)

    page.check('from there, the up arrow goes back to a card above, going nowhere else', [
        await shownStep(page),
        ['Rat A', 'Rat B', 'Bat'].includes(reachedFromBackOut),
        (await foeCards(page)).filter(card => card.endsWith('◻')).length,
    ], ['CHOICE', true, 1])
    await page.press('ArrowDown')
    page.check(
        'and the down arrow reaches the button backing out again',
        await page.evaluate(`document.activeElement?.classList.contains('cancel') === true`),
        true,
    )
    await page.press('Tab', { shift: true })
    page.check('Shift+Tab comes back to the cards, on the card left', await focusedTarget(page), reachedFromBackOut)
    await toggleKeys(page)
    page.check(
        'with the keys shown, the button backing out shows Escape',
        await page.evaluate(`document.querySelector('.viewport .option.cancel kbd')?.textContent`),
        'Esc',
    )
    await page.screenshot('rpg-target-keys')
    await toggleKeys(page)
    await page.evaluate(`document.querySelector('.viewport .screen')
  .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }))`)
    await pause(600)
    page.check('the right button backs out', await shownStep(page), 'Picked: Back.')
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await page.clickAt('.viewport .character .target')
    await pause(600)
    page.check('a click on the bat\'s picture on the stage picks it, as its card', await shownStep(page), 'Picked again: Bat.')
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
    await page.press('e')
    await pause(400)
    page.check('without a menu, E does nothing in a walk', [await isWalking(page), await page.evaluate(`!!document.querySelector('.walk-button.menu')`)], [
        true,
        false,
    ])
}

/**
 * Makes camp and looks around: the line said at once, on a page of the camp, then whether the camp's menu came back
 * and closing it went back to the walk.
 */
async function lookAround(page) {
    await page.press('e')
    await pause(600)
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await pickOption(page, 'Look around')
    await pause(900)
    const said = (await shownStep(page)).trim()

    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    const isMenuBack = await page.evaluate(`[...document.querySelectorAll('.viewport .option')].some(option => option.textContent.trim() === 'Close')`)

    await pickOption(page, 'Close')
    await pause(900)
    return [said, isMenuBack, await isWalking(page)]
}

/** The Cellar of cellarGame.mjs: camp from the walk, then the rats' fight on their cards. */
async function cellarCampAndRats(page, url, output) {
    await previewCellar(page, url, output)
    await pause(600)
    await toggleKeys(page)
    page.check(
        'with the keys shown, the walk\'s Menu button shows E',
        await page.evaluate(`document.querySelector('.viewport .walk-button.menu kbd')?.textContent`),
        'E',
    )
    await page.screenshot('rpg-walk-keys')
    await toggleKeys(page)
    const where = await announced(page)

    await page.press(' ')
    await page.press('Enter')
    await pause(600)
    page.check('Space and Enter leave the walk as it is', await isWalking(page), true)
    await page.press('e')
    await pause(600)
    page.check('E makes camp', await shownStep(page), 'You set the lantern down on a flagstone and rest a moment.')
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    page.check('the camp’s menu: Party, Items and Look around, Close apart', await page.evaluate(`[...document.querySelectorAll('.viewport .option')]
  .map(option => option.textContent.trim())`), ['Party', 'Items', 'Look around', 'Close'])
    await page.screenshot('rpg-camp')
    await pickOption(page, 'Party')
    await pause(600)
    page.check('Party checks the party, its cards full screen with their gauges (`[check party]`)', await page.evaluate(`[
  ...document.querySelectorAll('.viewport [role=dialog][aria-label="Party"] .card'),
].map(card => [card.querySelector('.plate').textContent.trim(), card.querySelectorAll('.card-gauge').length])`), [['Linnet', 1]])
    await page.screenshot('rpg-party-check')
    await page.press('Escape')
    await pause(600)
    page.check('Escape closes it, back to the camp’s menu', await page.evaluate(`[...document.querySelectorAll('.viewport .option')]
  .map(option => option.textContent.trim())`), ['Party', 'Items', 'Look around', 'Close'])
    await page.press('Escape')
    await pause(900)
    page.check('Escape closes the camp, back to the walk where it stood', [await isWalking(page), await announced(page)], [true, where])

    page.check('nothing to observe at the stairs, said at once, the camp’s menu back, then the walk', await lookAround(page), [
        'Nothing here but dust and the smell of old cider.',
        true,
        true,
    ])
    await placeParty(page, '3,8', 'south', { openPanel: true })
    page.check('the apple store observed, said at once, the camp’s menu back, then the walk', await lookAround(page), [
        'Someone has scratched a tally into the wall: forty marks, and an apple drawn beside them.',
        true,
        true,
    ])

    await placeParty(page, '2,3', 'south', { openPanel: true })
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
    await page.press('Enter', { text: '\r' })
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
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await pickOption(page, 'Attack')
    await pause(900)
    await page.press('Tab')
    await page.hover('.viewport .foe-sprite .target')
    await pause(200)
    page.check('the pointer over a rat standing in the view marks it and its card, the focus away on the button backing out', [
        await foeCards(page),
        await page.evaluate(`document.querySelectorAll('.viewport .foe-sprite .target-mark').length`),
    ], [['Rat A ◻'], 1])
    await page.screenshot('rpg-target-sprite')
    await page.clickAt('.viewport .foe-sprite .target')
    await pause(600)
    page.check('a click on the rat standing in the view picks it, as its card', await shownStep(page), 'Your boot catches Rat A. It squeals and flees.')
}

const SEVERAL_FOES = `[stats: Rat has HP 6]
[decision: Kind = Rat | Moth]
[foes: Moth]
[set: Kind = Rat]
[foes: add {Kind}]
[foes: add {Kind}]
Three foes: {HP of Rat A} and {HP of Rat B} HP.
[loop]
[choice: Aim on foes]
> Back = Back [cancel]
[if: Aim is Back]
[break]
[end]
[add: HP of {Aim} -2]
[flash: red on {Aim}]
Struck {Aim}: {HP of Rat A} and {HP of Rat B} HP.
[foes: remove {Aim}]
[if: no foes are left]
[break]
[end]
[end]
All gone.`

/** Foes added by a value, each with its own counters, aimed at by the card a choice on foes with no card option picks. */
async function severalFoes(page, url) {
    await createProjectWithStory(page, url, 'Several foes', SEVERAL_FOES)
    page.check('the import accepts stats, cards added and named by a value', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)
    page.check('the cards added are lettered as one row, each rat with its own HP', [await shownStep(page), await foeCards(page)], [
        'Three foes: 6 and 6 HP.',
        ['Moth', 'Rat A', 'Rat B'],
    ])
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    await page.evaluate(`document.querySelector('.viewport .party.foes .target[aria-label="Rat B"]').click()`)
    await pause(600)
    page.check('the card picked takes the blow', await shownStep(page), 'Struck Rat B: 6 and 4 HP.')

    for (const name of ['Moth', 'Rat A']) {
        await advanceUntil(page, step => step === 'CHOICE')
        await pause(900)
        await page.evaluate(`document.querySelector('.viewport .party.foes .target[aria-label="${name}"]').click()`)
        await pause(600)
    }
    await advanceUntil(page, step => step === 'All gone.')
    page.check('the fight ends when no foe is left', [await shownStep(page), await foeCards(page)], ['All gone.', []])
}

export default async function check(page, { url, output }) {
    await severalFoes(page, url)
    await foesInAWalk(page, url)
    await cellarCampAndRats(page, url, output)
}
