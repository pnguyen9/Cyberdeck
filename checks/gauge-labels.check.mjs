// A gauge's label is read whole however long it is and however large the text: in the stage's corners, beside its
// numbers or over them on lines of its own, never cut short, its gauge inside the stage and clear of the one across.
// Its border lights up under the pointer, and a click shows it large; what is drawn over a gauge still takes its own clicks.
import { createProjectWithStory, middleOf, pause } from './harness.mjs'

const LONG_NAME = 'Grimbald the Perpetually Disappointed Keeper of the Lower Middle Stair and its Adjoining Cupboards'

const STORY = `[counter: HP = 20]
[counter: Foe HP = 9]
[decision: Way = Up | Down | Along]
[gauge: HP / 30 top left numbers = Hero]
[gauge: Foe HP / 9 top right numbers = ${LONG_NAME}]
# Stair
Somebody is on the stair.
[choice: Way]
> Go up = Up
> Go down = Down
> Go along = Along`

/** Each gauge's label, whether it is cut, and where its gauge stands in the stage. */
function gauges(page) {
    return page.evaluate(`(() => {
    const stage = document.querySelector('.viewport .screen').getBoundingClientRect()
    return [...document.querySelectorAll('.viewport .gauges .gauge')].map(gauge => {
      const label = gauge.querySelector('.label')
      const box = gauge.getBoundingClientRect()
      const words = label.getBoundingClientRect()
      const numbers = gauge.querySelector('.numbers').getBoundingClientRect()
      return {
        text: label.textContent,
        isWhole: label.scrollWidth <= label.clientWidth + 1 && getComputedStyle(label).textOverflow === 'clip',
        isInside: box.left >= stage.left && box.right <= stage.right && box.top >= stage.top,
        isClear: words.right <= numbers.left + 1 || words.bottom <= numbers.top + 1,
        left: box.left, right: box.right,
      }
    })
  })()`)
}

/** Over the part of the gauges an element covers, how many of the points sampled there are, and how many a gauge would take the click of. */
function pointsOver(page, selector) {
    return page.evaluate(`(() => {
    const covers = [...document.querySelectorAll(${JSON.stringify(selector)})].map(element => element.getBoundingClientRect())
    const isCovered = (x, y) => covers.some(box => x > box.left && x < box.right && y > box.top && y < box.bottom)
    const points = [...document.querySelectorAll('.viewport .enlarge-button')].flatMap(button => {
      const box = button.getBoundingClientRect()
      return Array.from({ length: 100 }, (_, index) => [
        box.left + box.width * (index % 10 + 0.5) / 10,
        box.top + box.height * (Math.floor(index / 10) + 0.5) / 10,
      ])
    }).filter(([x, y]) => isCovered(x, y))
    return { isOver: points.length > 0, taken: points.filter(([x, y]) => document.elementFromPoint(x, y)?.closest('.enlarge-button')).length }
  })()`)
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Stair', STORY)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .gauges .gauge')

    for (const size of ['100%', '150%']) {
        await page.clickButton('Settings', '.viewport .quick-button')
        await pause(300)
        await page.clickButton('Accessibility', '.category-button')
        await pause(200)
        await page.clickButton(size, '.overlay [aria-label="Text size"] .choice-button')
        await page.evaluate(`document.querySelector('.overlay .close-button').click()`)
        await pause(500)
        const shown = await gauges(page)

        page.check(
            `text at ${size}, both labels are read whole, clear of their numbers, inside the stage`,
            shown.map(({ text, isWhole, isInside, isClear }) => [text, isWhole, isInside, isClear]),
            [['Hero', true, true, true], [LONG_NAME, true, true, true]]
        )
        page.check(`text at ${size}, the two gauges stand clear of each other`, shown[0].right <= shown[1].left, true)
        await page.screenshot(`labels-${size.slice(0, -1)}`)
    }

    const hovered = await middleOf(page, '.viewport .gauges .gauge')
    const border = () => page.evaluate(`getComputedStyle(document.querySelector('.viewport .gauges .enlarge-button')).borderColor`)

    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hovered.x, y: hovered.y })
    await pause(200)
    page.check('under the pointer, a gauge lights its border', await border(), 'rgb(158, 234, 255)')
    await page.screenshot('hover')
    await page.clickAt('.viewport .gauges .gauge')
    await pause(300)
    page.check('clicked, it shows large over the stage', await page.evaluate(`document.querySelector('.viewport .close-up h2')?.textContent`), 'Hero')
    await page.press('Escape')
    page.check('closed, the stage is back', await page.evaluate(`document.querySelector('.viewport .close-up') === null`), true)

    await page.clickButton('State', '.quick-button')
    await pause(300)
    await page.screenshot('state-over')
    page.check('the State panel over a gauge takes its own clicks', await pointsOver(page, '.state-panel'), { isOver: true, taken: 0 })
    await page.press('Escape')

    for (let presses = 0; presses < 6 && !(await page.evaluate(`document.querySelector('.viewport .option') !== null`)); presses++) {
        await page.press(' ')
        await pause(400)
    }
    // The options drawn over the gauges, wherever this story's own look would put them.
    await page.evaluate(`document.querySelector('.viewport .option').style.cssText = 'position: fixed; inset: 0 0 auto 0; height: 40vh'`)
    await page.screenshot('option-over')
    page.check('an option over a gauge takes its own clicks', await pointsOver(page, '.viewport .option'), { isOver: true, taken: 0 })
}
