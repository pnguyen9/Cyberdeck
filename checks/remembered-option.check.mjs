// The option picked last, remembered at the player's request: off by default, a choice's options open on the first,
// which Space picks as Enter does;
// turned on in Accessibility, the next choice opens on the option at the place picked, Enter picking it again, and
// a choice with fewer options opens on its last.
import { createProjectWithStory, pause } from './harness.mjs'

const STORY = `Morning.
[choice: Wake]
> Get up = Up
> Stay in bed = Bed
The sun is up.
[choice: Breakfast]
> Tea = Tea
> Coffee = Coffee
> Juice = Juice
> Water = Water
Breakfast is over.
[choice: Lunch]
> Soup = Soup
> Salad = Salad
> Pasta = Pasta
> Bread = Bread
Lunch is over.
[choice: Dinner]
> Fish = Fish
> Rice = Rice
> Stew = Stew
Dinner is over.
[choice: Night]
> Sleep = Sleep
> Read = Read
The end.`

/** The text of the option that has the focus, and whether it shows it as a keyboard's focus; null when none has it. */
const FOCUSED_OPTION = `(() => {
  const focused = document.activeElement
  return focused?.classList.contains('option') ? [focused.textContent.trim(), focused.matches(':focus-visible')] : null
})()`

const shownText = page => page.evaluate(`document.querySelector('.viewport .text')?.textContent`)

const hasOptions = page => page.evaluate(`document.querySelectorAll('.viewport .option').length > 0`)

/** Moves on to the next choice, then waits for its options to take clicks. */
async function reachChoice(page) {
    for (let press = 0; press < 6 && !await hasOptions(page); press++) {
        await page.press(' ')
    }
    await pause(700)
}

/** Picks the third option from the keyboard, the first focused: down twice, then Enter. */
async function pickThirdByKeys(page) {
    for (let press = 0; press < 2; press++) {
        await page.press('ArrowDown')
    }
    await page.press('Enter', { text: '\r' })
    await pause(300)
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Meals', STORY)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)

    await reachChoice(page)
    page.check('the first choice opens on its first option, shown as focused', await page.evaluate(FOCUSED_OPTION), ['Get up', true])
    await page.press(' ')
    await pause(300)
    page.check('Space picks it, as Enter does', await shownText(page), 'The sun is up.')
    await reachChoice(page)
    page.check('the next choice opens on its first option too', await page.evaluate(FOCUSED_OPTION), ['Tea', true])
    await pickThirdByKeys(page)
    page.check('the third option is picked from the keyboard', await shownText(page), 'Breakfast is over.')
    await reachChoice(page)
    page.check('off by default, the next choice opens on its first option too', await page.evaluate(FOCUSED_OPTION), ['Soup', true])

    await page.press('o')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    const rememberCheck = `[...document.querySelectorAll('.overlay .check')]
    .find(label => label.textContent.includes('Remember the option'))
    .querySelector('input')`

    page.check('the setting is offered in Accessibility, off', await page.evaluate(`${rememberCheck}.checked`), false)
    await page.evaluate(`${rememberCheck}.click()`)
    await pause(100)
    await page.screenshot('setting')
    await page.press('Escape')
    await pause(300)
    await pause(700)
    page.check('turned on, the choice shown opens again on the third option, the place picked', await page.evaluate(FOCUSED_OPTION), ['Pasta', true])

    await page.press('Enter', { text: '\r' })
    await pause(300)
    page.check('Enter picks it', await shownText(page), 'Lunch is over.')
    await reachChoice(page)
    page.check('turned on, the next choice opens on its third option, shown as focused', await page.evaluate(FOCUSED_OPTION), ['Stew', true])
    await page.screenshot('remembered')

    await page.press('Enter', { text: '\r' })
    await pause(300)
    page.check('Enter picks it again', await shownText(page), 'Dinner is over.')
    await reachChoice(page)
    page.check('a choice of two opens on its last option', await page.evaluate(FOCUSED_OPTION), ['Read', true])
}
