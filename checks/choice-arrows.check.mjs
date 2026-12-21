// The arrows at a choice move the focus from button to button the way they stand on the screen, never going back or
// on: up and down a column of options, the small button backing out (`[cancel]`) under it reached too, and left and right
// along a row of options below the stage (`[choice: … below]`), down to its button backing out; a settings panel open
// over the choice keeps its own arrows. Escape still presses the button backing out.
import { createProjectWithStory, pause, shownStep } from './harness.mjs'

const STORY = `A door, and a corridor.
[choice: Way]
> North = North
> South = South
> Stay = Stay [cancel]
You went {Way}.
[choice: Move below]
> Strike = Strike
> Guard = Guard
> Flee = Flee
> Wait = Wait [cancel]
You chose {Move}.`

/** The text of the button with the focus, and whether it backs out; null when no option has it. */
const focusedButton = page => page.evaluate(`(() => {
  const focused = document.activeElement
  return focused?.classList.contains('option') ? [focused.textContent.trim(), focused.classList.contains('cancel')] : null
})()`)

async function pressAll(page, keys) {
    for (const key of keys) {
        await page.press(key)
    }
    await pause(150)
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Arrows', STORY)
    page.check('the import accepts the story', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
    await page.press(' ')
    await page.waitFor('.viewport .option')
    await pause(900)
    page.check('a column of options opens on its first', await focusedButton(page), ['North', false])
    await pressAll(page, ['ArrowDown', 'ArrowDown'])
    page.check('the down arrow reaches the button backing out under the options', await focusedButton(page), ['Stay', true])
    await pressAll(page, ['ArrowDown'])
    page.check('and goes around to the first option from it', await focusedButton(page), ['North', false])
    await pressAll(page, ['ArrowLeft', 'ArrowRight', 'ArrowLeft'])
    page.check('left and right, nothing beside, stay on the option and go neither back nor on', [await shownStep(page), await focusedButton(page)], [
        'CHOICE',
        ['North', false],
    ])
    await page.press('o')
    await pause(300)
    await page.press('ArrowDown')
    await page.press('Escape')
    await pause(300)
    page.check('under the settings, the arrows are the panel’s', await shownStep(page), 'CHOICE')
    await page.press('Escape')
    await pause(600)
    page.check('Escape presses the button backing out', await shownStep(page), 'You went Stay.')

    await page.press(' ')
    await page.waitFor('.viewport .choice-menu.below')
    await pause(900)
    page.check('a row of options below opens on its first', await focusedButton(page), ['Strike', false])
    await pressAll(page, ['ArrowRight', 'ArrowRight'])
    page.check('the right arrow goes along the row', await focusedButton(page), ['Flee', false])
    await pressAll(page, ['ArrowRight'])
    page.check('and around to its start', await focusedButton(page), ['Strike', false])
    await pressAll(page, ['ArrowLeft'])
    page.check('the left arrow goes around the other way, never going back', [await shownStep(page), await focusedButton(page)], ['CHOICE', ['Flee', false]])
    await pressAll(page, ['ArrowDown'])
    page.check('the down arrow reaches the button backing out under the row', await focusedButton(page), ['Wait', true])
    await pressAll(page, ['ArrowUp'])
    page.check('the up arrow comes back to the option above it', await focusedButton(page), ['Guard', false])
    await page.press('Enter', { text: '\r' })
    await pause(600)
    page.check('Enter picks it', await shownStep(page), 'You chose Guard.')
}
