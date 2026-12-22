// Interface size, beside Text size: the text box, the menu, the choices, the gauges and the panels drawn
// larger, the pictures keeping the stage; the text drawn at the larger of the two sizes; everything
// within the stage at 150 %, the menu clear of the gauges, on a desktop and on a phone; a gauge widening
// to show a long name whole; a grid's caption within the stage, under the menu and the grid, the grid
// clear of the gauges; Reset taking it back to 100 %.
import { createProjectWithStory, pause, pickOption } from './harness.mjs'

/** A page as long as two full lines of the text box hold. */
const LONG_PAGE =
    '— Ada: This page is long on purpose, as long as two full lines of the text box allow, so that a larger interface wraps it onto more lines than before.'

const STORY = `[list: Shown = a | b | c | d]
[counter: Courage = 6]
[counter: Fear of the Bottomless Pit = 4]
[gauge: Courage / 10 top left numbers]
[gauge: Fear of the Bottomless Pit / 10 top right numbers]
${LONG_PAGE}
[choice: Answer]
> Speak up, loud and clear, for everyone to hear = Speak
> Say nothing at all, and wait = Silent
> Walk away from the whole business = Leave
[choice: Cell grid 2 × 2 from Shown]
> Picked {Cell} of the grid, its caption long enough to fill the text box from one side to the other.
The end.`

/** Where the parts of the interface stand, in pixels of the window, and the stage they must keep within. */
const layout = page => page.evaluate(`(() => {
  const box = element => element === null
    ? null
    : (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(element.getBoundingClientRect())
  return {
    stage: box(document.querySelector('.viewport .screen')),
    scene: box(document.querySelector('.viewport .scene')),
    textBox: box(document.querySelector('.viewport .textbox')),
    menu: box(document.querySelector('.viewport .quick-menu')),
    options: box(document.querySelector('.viewport .choice-menu')),
    grid: box(document.querySelector('.viewport .grid-menu')),
    gauges: [...document.querySelectorAll('.viewport .corner')].map(box),
    namesCutShort: [...document.querySelectorAll('.viewport .gauge .label')].filter(label => label.scrollWidth > label.clientWidth).length,
    // As drawn: the size laid out, times how much the interface's stage is scaled.
    fontSize: parseFloat(getComputedStyle(document.querySelector('.viewport .textbox .text') ?? document.body).fontSize)
      * document.querySelector('.viewport .screen').getBoundingClientRect().width / document.querySelector('.viewport .screen').offsetWidth,
  }
})()`)

const isWithin = (inner, outer) =>
    inner.left >= outer.left - 1 && inner.right <= outer.right + 1 && inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1
const overlaps = (first, second) =>
    first.left < second.right && second.left < first.right && first.top < second.bottom && second.top < first.bottom

async function chooseSize(page, setting, size) {
    await page.evaluate(`[...document.querySelectorAll('.overlay [aria-label=${JSON.stringify(setting)}] .choice-button')]
    .find(button => button.textContent.trim() === ${JSON.stringify(size)})
    .click()`)
    await pause(150)
}

const hints = page => page.evaluate(`[...document.querySelectorAll('.overlay .setting')]
  .slice(0, 2)
  .map(setting => setting.querySelector('.setting-value').textContent.trim())`)

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Larger', STORY)
    page.check('the story imports without problems', await page.evaluate(`document.querySelectorAll('.import .problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .textbox')
    await pause(2500)
    const normal = await layout(page)
    const titleHeight = () => page.evaluate(`document.querySelector('.overlay h2').getBoundingClientRect().height`)

    await page.press('o')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    const normalTitle = await titleHeight()

    page.check('Interface size comes first, each size saying what it changes', await hints(page), [
        'Buttons, panels and text.',
        'Only the text, when set larger than the interface. The text is shown at 100%.',
    ])
    await chooseSize(page, 'Interface size', '125%')
    await chooseSize(page, 'Text size', '150%')
    page.check('the larger text size wins', (await hints(page))[1], 'Only the text, when set larger than the interface. The text is shown at 150%.')
    await chooseSize(page, 'Interface size', '150%')
    await chooseSize(page, 'Text size', '125%')
    page.check(
        'the larger interface size wins',
        (await hints(page))[1],
        'Only the text, when set larger than the interface. The text is shown at 150%.',
    )
    page.check('the panel is drawn larger', Math.round(await titleHeight() / normalTitle * 10) / 10, 1.5)
    page.check('the categories still fit and scroll', await page.evaluate(`(() => {
    const panel = document.querySelector('.overlay').getBoundingClientRect()
    const category = document.querySelector('.overlay .category')
    category.scrollTop = category.scrollHeight
    const last = category.lastElementChild.getBoundingClientRect()
    return last.bottom <= category.getBoundingClientRect().bottom + 1 && last.right <= panel.right
  })()`), true)
    await page.screenshot('settings-150')
    await page.press('Escape')
    await pause(300)

    const large = await layout(page)

    page.check('the pictures keep the whole stage', [large.scene, large.stage], [normal.scene, normal.stage])
    page.check('the text is drawn half as large again', Math.round(large.fontSize / normal.fontSize * 100) / 100, 1.5)
    page.check(
        'the text box, the menu and the gauges stay within the stage',
        [isWithin(large.textBox, large.stage), isWithin(large.menu, large.stage), large.gauges.every(gauge => isWithin(gauge, large.stage))],
        [true, true, true],
    )
    page.check(
        'the menu stands over the text box, the gauges apart and clear of it',
        [
            large.menu.bottom <= large.textBox.top,
            overlaps(large.gauges[0], large.gauges[1]),
            large.gauges.some(gauge => overlaps(gauge, large.menu)),
        ],
        [true, false, false],
    )
    page.check('a long gauge name is shown whole', large.namesCutShort, 0)
    await page.screenshot('page-150')

    await page.press(' ')
    await pause(1000)
    const choosing = await layout(page)

    page.check(
        'the options stay within the stage, above the menu',
        [isWithin(choosing.options, choosing.stage), choosing.options.bottom <= choosing.menu.top + 1],
        [true, true],
    )
    page.check('every option is within reach', await page.evaluate(`(() => {
    const menu = document.querySelector('.viewport .choice-menu .options')
    menu.scrollTop = menu.scrollHeight
    const last = [...menu.querySelectorAll('.option')].at(-1).getBoundingClientRect()
    return last.bottom <= menu.getBoundingClientRect().bottom + 1 && last.right <= menu.getBoundingClientRect().right
  })()`), true)
    await page.screenshot('choice-150')

    // A phone held upright, then sideways.
    for (const [name, width, height] of [['phone', 390, 844], ['phone-sideways', 844, 390]]) {
        await page.setViewport(width, height, 2)
        await pause(400)
        const phone = await layout(page)

        page.check(`on a ${name}, the options stay within the stage`, isWithin(phone.options, phone.stage), true)
        await page.screenshot(`choice-${name}`)
    }
    await page.resetViewport()
    await pause(300)

    // Back a page: at a choice, the arrows move over its options.
    await page.press('Backspace')
    await pause(600)
    await page.setViewport(390, 844, 2)
    await pause(400)
    const upright = await layout(page)

    page.check(
        'on a phone, the page stays within the stage',
        [isWithin(upright.textBox, upright.stage), isWithin(upright.menu, upright.stage)],
        [true, true],
    )
    await page.screenshot('page-phone')
    await page.resetViewport()
    await pause(300)

    await page.press(' ')
    await pause(1000)
    await pickOption(page, 'Say nothing at all, and wait')
    await pause(1000)
    const grid = await layout(page)

    page.check(
        "a grid's caption stays within the stage, the menu and the grid above it",
        [isWithin(grid.textBox, grid.stage), grid.menu.bottom <= grid.textBox.top, grid.grid.bottom <= grid.menu.top + 1],
        [true, true, true],
    )
    page.check('the grid keeps clear of the gauges in the top corners', grid.gauges.some(gauge => overlaps(gauge, grid.grid)), false)
    await page.screenshot('grid-150')

    await page.evaluate(
        `[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim() === 'Settings').click()`,
    )
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    await page.clickButton('Back to default accessibility', '.overlay .wide-button')
    await pause(150)
    page.check(
        'the defaults take the interface back to 100 %',
        await page.evaluate(`document.querySelector('.overlay [aria-label="Interface size"] .active').textContent.trim()`),
        '100%',
    )
}
