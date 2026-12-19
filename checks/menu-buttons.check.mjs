// Menu buttons, in the General settings, after the reset of speeds and volumes, with help that fits
// each choice. Shown or folded by hand (the default): ☰ folds and unfolds the menu, which stays as the
// player left it, after a reload too; the gauges take the space it frees; the keys of its buttons work
// while it is folded, ☰ glowing and saying so while auto mode runs. Always shown: no ☰. Shown when
// needed: folded from the start, ☰ unfolds it for one use, and using a button or moving on folds it
// again, a button clicked or reached by keyboard handing its focus to ☰; auto mode moving on by itself
// leaves it unfolded. A grid takes the space the folded menu frees, and keeps clear of the gauges in
// the top corners at 150 %. With a single gauge in the bottom left corner, a grid squeezed above it
// stays clear of it as B unfolds the menu and the gauge rises with it.
import { createProjectWithStory, pause, shownStep } from './harness.mjs'

const STORY = `[list: Shown = a | b | c | d]
[counter: Courage = 6]
[counter: Luck = 3]
[counter: Fear = 4]
[gauge: Courage / 10 top left]
[gauge: Luck / 10 top right]
[gauge: Fear / 10 bottom left]
The first page.
The second page.
The third page.
The fourth page.
The fifth page.
[choice: Cell grid 1 × 4 from Shown]
> Picked {Cell}.
The end.`

const RISING_STORY = `[list: Shown = a | b | c | d | e | f | g | h | i | j | k | l | m | n | o | p | q | r]
[counter: Fear = 4]
[gauge: Fear / 10 bottom left]
The page before the grid.
[choice: Cell grid 6 × 3 from Shown]
> Picked {Cell}.
The end.`

/** The menu as the player sees it: its buttons, what ☰ says, and where a bottom gauge stands. */
const menu = page => page.evaluate(`(() => {
  const fold = document.querySelector('.viewport .fold-button')
  return {
    buttons: [...document.querySelectorAll('.viewport .quick-button:not(.fold-button)')].length,
    fold: fold === null ? null : {
      expanded: fold.getAttribute('aria-expanded'),
      label: fold.getAttribute('aria-label'),
      lit: fold.classList.contains('lit'),
    },
    gaugeBottom: document.querySelector('.viewport .corner.bottom-left')?.getBoundingClientRect().bottom ?? null,
  }
})()`)

const clickFold = page => page.evaluate(`document.querySelector('.viewport .fold-button').click()`)
const openPanel = page => page.evaluate(`document.querySelector('.overlay')?.getAttribute('aria-label') ?? null`)

async function chooseMenuButtons(page, label) {
    await page.press('o')
    await page.waitFor('.overlay')
    await page.evaluate(`[...document.querySelectorAll('.overlay [aria-label="Menu buttons"] .choice-button')]
    .find(button => button.textContent.trim() === ${JSON.stringify(label)})
    .click()`)
    await pause(150)
    await page.press('Escape')
    await pause(300)
}

async function chooseInterfaceSize(page, label) {
    await page.press('o')
    await page.waitFor('.overlay')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    await page.evaluate(`[...document.querySelectorAll('.overlay [aria-label="Interface size"] .choice-button')]
    .find(button => button.textContent.trim() === ${JSON.stringify(label)})
    .click()`)
    await pause(150)
    await page.press('Escape')
    await pause(300)
}

async function preview(page) {
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(800)
}

async function theSetting(page) {
    await page.press('o')
    await page.waitFor('.overlay')
    page.check('Menu buttons is a General setting, folded by hand unless chosen', await page.evaluate(`(() => {
    const group = document.querySelector('.overlay [aria-label="Menu buttons"]')
    return [...group.querySelectorAll('.choice-button')]
      .map(button => button.textContent.trim() + (button.getAttribute('aria-checked') === 'true' ? ' ✓' : ''))
  })()`), ['Always shown', 'Shown or folded by hand ✓', 'Shown when needed'])
    page.check(
        'the setting follows the reset of speeds and volumes, its help about ☰ by hand',
        await page.evaluate(`(() => {
      const setting = document.querySelector('.overlay [aria-label="Menu buttons"]').closest('.setting')
      return [setting.previousElementSibling.textContent.trim(), setting.querySelector('.setting-value').textContent.trim()]
    })()`),
        [
            'Back to default speed and volumes',
            '☰ folds and unfolds them, and they stay as you leave them. Their keys work even when they’re folded.',
        ],
    )
    await page.screenshot('setting')
    await page.press('Escape')
    await pause(300)
}

async function foldedByHand(page) {
    const unfolded = await menu(page)

    page.check(
        'by hand, the menu shows its buttons and ☰ at its end',
        [unfolded.buttons > 5, unfolded.fold],
        [true, { expanded: 'true', label: 'Menu buttons', lit: false }],
    )
    page.check(
        '☰ ends the row',
        await page.evaluate(`document.querySelector('.viewport .quick-menu').lastElementChild.classList.contains('fold-button')`),
        true,
    )
    await clickFold(page)
    await pause(300)
    const folded = await menu(page)

    page.check('☰ folds the menu, only itself left', [folded.buttons, folded.fold.expanded], [0, 'false'])
    page.check('the gauge above the menu comes down into the space it frees', folded.gaugeBottom > unfolded.gaugeBottom + 20, true)
    page.check('clicking ☰ does not move the story on', await shownStep(page), 'The first page.')
    await page.screenshot('folded')

    await page.press('l')
    await pause(300)
    page.check('the log\'s key still opens it while folded', await openPanel(page), 'Log')
    await page.press('Escape')
    await pause(300)
    await page.press('a')
    await pause(200)
    page.check('auto on, ☰ glows and says so', (await menu(page)).fold, { expanded: 'false', label: 'Menu buttons, auto mode on', lit: true })
    await page.screenshot('folded-auto')
    await page.press('a')
    await pause(200)
    page.check('auto off, ☰ goes dark', (await menu(page)).fold.lit, false)
}

async function foldedAfterAReload(page) {
    await page.reload()
    await page.waitFor('.open-project')
    await page.evaluate(`document.querySelector('.open-project').click()`)
    await page.waitFor('.tab')
    await preview(page)
    page.check('the folded menu stays folded after a reload', [(await menu(page)).buttons, (await menu(page)).fold.expanded], [0, 'false'])
    await page.press('b')
    await pause(300)
    page.check('B unfolds it', [(await menu(page)).buttons > 5, (await menu(page)).fold.expanded], [true, 'true'])
}

async function alwaysShown(page) {
    await chooseMenuButtons(page, 'Always shown')
    page.check('always shown, the menu has no ☰', [(await menu(page)).buttons > 5, (await menu(page)).fold], [true, null])
    await page.press('b')
    await pause(300)
    page.check('and B folds nothing', (await menu(page)).buttons > 5, true)
}

async function shownWhenNeeded(page) {
    await chooseMenuButtons(page, 'Shown when needed')
    page.check('shown when needed, the menu starts folded', [(await menu(page)).buttons, (await menu(page)).fold.expanded], [0, 'false'])
    await clickFold(page)
    await pause(300)
    page.check('☰ unfolds it', (await menu(page)).buttons > 5, true)
    await page.press(' ')
    await pause(600)
    page.check('moving on folds it again', [await shownStep(page), (await menu(page)).buttons], ['The second page.', 0])
    await clickFold(page)
    await pause(300)
    await page.clickButton('Log', '.viewport .quick-button')
    await pause(300)
    await page.press('Escape')
    await pause(300)
    page.check('using one of its buttons folds it again', (await menu(page)).buttons, 0)
    await clickFold(page)
    await pause(300)
    await page.clickAt('.viewport .menu-buttons .quick-button:nth-child(1)')
    await pause(300)
    page.check(
        'a click on Back goes back, folding the menu and handing the focus to ☰',
        [await shownStep(page), (await menu(page)).buttons, await page.evaluate(`document.activeElement?.classList.contains('fold-button')`)],
        ['The first page.', 0, true],
    )
    await page.evaluate(`document.activeElement.blur()`)
}

// The keyboard reaches a button through ☰, then presses it: the focus comes back to ☰ once it folds.
async function keyboardThroughTheFold(page) {
    await page.evaluate(`document.querySelector('.viewport .fold-button').focus()`)
    await page.press('Enter', { text: '\r' })
    await pause(300)
    page.check('Enter on ☰ unfolds it', (await menu(page)).fold.expanded, 'true')
    await page.evaluate(
        `[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim() === 'Log').focus()`,
    )
    await page.press('Enter', { text: '\r' })
    await pause(400)
    page.check('Enter on Log opens the log', await openPanel(page), 'Log')
    await page.press('Escape')
    await pause(400)
    page.check(
        'closed, the log gives the focus to ☰, the menu folded',
        [await page.evaluate(`document.activeElement?.classList.contains('fold-button')`), (await menu(page)).buttons],
        [true, 0],
    )
    await page.evaluate(`document.activeElement.blur()`)
}

// Auto mode moves the story on by itself: the menu unfolded stays so, until one of its buttons is used.
async function autoModeLeavesItUnfolded(page) {
    await clickFold(page)
    await pause(300)
    await page.press('a')

    for (let wait = 0; wait < 40 && await shownStep(page) === 'The first page.'; wait++) {
        await pause(200)
    }
    page.check(
        'auto mode moving on leaves the menu unfolded',
        [await shownStep(page), (await menu(page)).fold.expanded],
        ['The second page.', 'true'],
    )
    await page.evaluate(`document.querySelector('.viewport .auto-button').click()`)
    await pause(300)
    page.check('the Auto button stops auto mode and folds the menu', [(await menu(page)).fold.lit, (await menu(page)).buttons], [false, 0])
}

// A grid at 150 %, reached by skipping, the menu folded, then unfolded.
async function gridAt150(page) {
    await chooseInterfaceSize(page, '150%')
    await page.press('s')
    page.check('skipping, ☰ glows and says so', (await menu(page)).fold, { expanded: 'false', label: 'Menu buttons, skipping read text', lit: true })

    for (let press = 0; press < 6 && await page.evaluate(`document.querySelector('.viewport .grid-menu') === null`); press++) {
        await page.press(' ')
        await pause(500)
    }
    await pause(500)
    const gridLayout = () => page.evaluate(`(() => {
    const box = element => (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(element.getBoundingClientRect())
    const overlaps = (first, second) => first.left < second.right && second.left < first.right
      && first.top < second.bottom && second.top < first.bottom
    const grid = box(document.querySelector('.viewport .grid-menu'))
    const corners = [...document.querySelectorAll('.viewport .corner')].map(box)
    const menu = box(document.querySelector('.viewport .quick-menu'))
    return { height: grid.bottom - grid.top, clear: corners.every(corner => !overlaps(corner, grid)) && !overlaps(menu, grid) }
  })()`)
    const foldedGrid = await gridLayout()

    page.check('the grid keeps clear of the gauges and the menu', foldedGrid.clear, true)
    await page.screenshot('grid-folded-150')
    await clickFold(page)
    await pause(400)
    const unfoldedGrid = await gridLayout()

    page.check('the menu unfolded, the grid still keeps clear of everything', unfoldedGrid.clear, true)
    page.check('folded, the menu left the grid more room', foldedGrid.height > unfoldedGrid.height, true)
    await page.screenshot('grid-unfolded-150')
}

// A single gauge in the bottom left corner, a wide grid above it, the menu folded by hand from the
// start, then unfolded by B: the gauge rises without changing size.
async function singleGaugeRises(page, url) {
    await chooseInterfaceSize(page, '100%')
    await chooseMenuButtons(page, 'Shown or folded by hand')
    await page.press('b')
    await pause(300)
    await createProjectWithStory(page, url, 'Rising gauge', RISING_STORY)
    await preview(page)
    page.check('the menu starts folded by hand', (await menu(page)).fold.expanded, 'false')

    for (let press = 0; press < 3 && await page.evaluate(`document.querySelector('.viewport .grid-menu') === null`); press++) {
        await page.press(' ')
        await pause(500)
    }
    const risingLayout = () => page.evaluate(`(() => {
    const box = element => (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(element.getBoundingClientRect())
    const overlaps = (first, second) => first.left < second.right && second.left < first.right
      && first.top < second.bottom && second.top < first.bottom
    const grid = box(document.querySelector('.viewport .grid-menu'))
    const gauge = box(document.querySelector('.viewport .corner.bottom-left'))
    const menu = box(document.querySelector('.viewport .quick-menu'))
    return { gaugeBottom: gauge.bottom, clear: !overlaps(gauge, grid) && !overlaps(menu, grid) }
  })()`)
    const lowGauge = await risingLayout()

    page.check('folded, the grid keeps clear of the gauge below it', lowGauge.clear, true)
    await page.press('b')
    await pause(400)
    const risenGauge = await risingLayout()

    page.check('B unfolds the menu, the gauge rising with it', risenGauge.gaugeBottom < lowGauge.gaugeBottom - 20, true)
    page.check('the grid keeps clear of the risen gauge', risenGauge.clear, true)
    await page.screenshot('grid-rising-gauge')
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Folding', STORY)
    page.check('the story imports without problems', await page.evaluate(`document.querySelectorAll('.import .problems li').length`), 0)
    await preview(page)
    await theSetting(page)
    await foldedByHand(page)
    await foldedAfterAReload(page)
    await alwaysShown(page)
    await shownWhenNeeded(page)
    await keyboardThroughTheFold(page)
    await autoModeLeavesItUnfolded(page)
    await gridAt150(page)
    await singleGaugeRises(page, url)
}
